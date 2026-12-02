import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateEmissionsForFuelMap,
  calculateVesselEmissions,
  classifyPortStayScope,
  classifyVoyageScope,
  validateLogs,
} from './calculator';
import { isEeaPort, getPortByLocode } from './ports';
import { buildThetisMrvJson, buildThetisMrvXml, buildVerifierExcelWorkbookXml } from './exporters';
import {
  BunkerDeliveryNote,
  OperationalReport,
  Ship,
  VesselEmissionProfile,
} from '../../types/vessel';

const sampleProfile: VesselEmissionProfile = {
  vessel_id: 'ship-test',
  imo_number: 'IMO 9143398',
  ship_type: 'General Cargo Ship',
  gross_tonnage: 14500,
  net_tonnage: 8200,
  deadweight_tonnage: 22000,
  eedi_eexi_value: 10.8,
  monitoring_method: 'BDN_STOCKTAKE',
  lng_methane_slip_percent: 0,
  initial_rob: {
    HFO: 500,
    MDO_MGO: 100,
  },
};

const sampleShip: Ship = {
  id: 'ship-test',
  name: 'TEST CARRIER',
  imo: 'IMO 9143398',
  type: 'General Cargo Ship',
  flag: 'Marshall Islands',
  classification: 'DNV GL',
  grossTonnage: 14500,
  crew: [],
  documents: [],
  maintenance: [],
  addedAt: '01/01/2026',
  emissionProfile: sampleProfile,
};

test('EEA port registry classifies EU27, Norway, Iceland, Outermost Regions, and Non-EEA accurately', () => {
  assert.equal(isEeaPort('NLRTM'), true);
  assert.equal(isEeaPort('BGVAR'), true);
  assert.equal(isEeaPort('NOOSL'), true);
  assert.equal(isEeaPort('ISREK'), true);
  assert.equal(isEeaPort('LBBEY'), false);
  assert.equal(isEeaPort('MZMPM'), false);
  assert.equal(isEeaPort('GBFXT'), false);

  const lasPalmas = getPortByLocode('ESLPA');
  assert.equal(lasPalmas?.is_eea, true);
  assert.equal(lasPalmas?.is_outermost_region, true);
});

test('EU MRV & EU ETS voyage leg and port stay scope classification', () => {
  assert.deepEqual(classifyVoyageScope('NLRTM', 'DEHAM'), {
    scope: 'INTRA_EEA',
    isEuMrvApplicable: true,
    etsFactor: 1.0,
  });
  assert.deepEqual(classifyVoyageScope('LBBEY', 'GRPIR'), {
    scope: 'INCOMING_EEA',
    isEuMrvApplicable: true,
    etsFactor: 0.5,
  });
  assert.deepEqual(classifyVoyageScope('NLRTM', 'LBBEY'), {
    scope: 'OUTGOING_EEA',
    isEuMrvApplicable: true,
    etsFactor: 0.5,
  });
  assert.deepEqual(classifyVoyageScope('MZMPM', 'ZADUR'), {
    scope: 'NON_EEA',
    isEuMrvApplicable: false,
    etsFactor: 0.0,
  });

  assert.deepEqual(classifyPortStayScope('NLRTM'), {
    scope: 'INTRA_EEA',
    isEuMrvApplicable: true,
    etsFactor: 1.0,
  });
  assert.deepEqual(classifyPortStayScope('LBBEY'), {
    scope: 'NON_EEA',
    isEuMrvApplicable: false,
    etsFactor: 0.0,
  });
});

test('IPCC AR5 emission factors and GWP100 CO2e calculation (HFO, LFO, MDO_MGO, LNG + slip, BDN biofuel override)', () => {
  // 100 MT HFO: CO2 = 311.4, CH4 = 0.005, N2O = 0.018
  // CO2e = 311.4 + (0.005 * 28) + (0.018 * 265) = 311.4 + 0.14 + 4.77 = 316.31
  const hfo = calculateEmissionsForFuelMap({ HFO: 100 });
  assert.equal(hfo.co2_mt, 311.4);
  assert.equal(hfo.ch4_mt, 0.005);
  assert.equal(hfo.n2o_mt, 0.018);
  assert.equal(hfo.co2e_mt, 316.31);

  // 10 MT LFO: CO2 = 31.51
  const lfo = calculateEmissionsForFuelMap({ LFO: 10 });
  assert.equal(lfo.co2_mt, 31.51);

  // 10 MT MDO_MGO: CO2 = 32.06
  const mgo = calculateEmissionsForFuelMap({ MDO_MGO: 10 });
  assert.equal(mgo.co2_mt, 32.06);

  // 100 MT LNG with 0% slip: CO2 = 275.0
  const lngNoSlip = calculateEmissionsForFuelMap({ LNG: 100 }, { ...sampleProfile, lng_methane_slip_percent: 0 });
  assert.equal(lngNoSlip.co2_mt, 275);

  // 100 MT LNG with 3.1% methane slip: CH4 slip = 3.1 MT -> +86.8 MT CO2e!
  const lngSlip = calculateEmissionsForFuelMap({ LNG: 100 }, { ...sampleProfile, lng_methane_slip_percent: 3.1 });
  assert.ok(lngSlip.ch4_mt > 3.1);
  assert.ok(lngSlip.co2e_mt > lngNoSlip.co2e_mt + 75);

  // BDN certified biofuel override (custom_ef_co2 = 0)
  const bioBdn: BunkerDeliveryNote = {
    id: 'bdn-bio',
    vessel_id: 'ship-test',
    bdn_number: 'BDN-BIO-01',
    bunkering_date_utc: '2026-01-05T10:00:00Z',
    port_un_locode: 'NLRTM',
    fuel_grade: 'BIOFUEL',
    mass_mt: 50,
    density_kg_m3: 880,
    sulfur_percent: 0.01,
    lcv_mj_kg: 37.2,
    custom_ef_co2: 0,
  };
  const bio = calculateEmissionsForFuelMap({ BIOFUEL: 10 }, sampleProfile, [bioBdn], '2026-01-10T12:00:00Z');
  assert.equal(bio.co2_mt, 0);
});

test('End-to-end segmentation (Intra-EEA leg, EEA Port Stay, Outgoing-EEA leg, Non-EEA leg) and IMO DCS vs EU MRV totals', () => {
  const bdns: BunkerDeliveryNote[] = [
    {
      id: 'bdn-1',
      vessel_id: 'ship-test',
      bdn_number: 'BDN-RTM-100',
      bunkering_date_utc: '2026-02-03T10:00:00Z',
      port_un_locode: 'DEHAM',
      fuel_grade: 'HFO',
      mass_mt: 100,
      density_kg_m3: 985,
      sulfur_percent: 0.45,
      lcv_mj_kg: 40.5,
    },
  ];

  const reports: OperationalReport[] = [
    // Leg 1: Intra-EEA (NLRTM -> DEHAM)
    {
      id: 'r1',
      vessel_id: 'ship-test',
      voyage_number: 'VOY-2601',
      event_type: 'DEPARTURE',
      timestamp_utc: '2026-02-01T08:00:00Z',
      port_un_locode: 'NLRTM',
      distance_over_ground_nm: 0,
      steaming_hours: 0,
      cargo_carried_mt: 15000,
      fuel_consumed_by_consumer: { me: {}, ae: {}, boiler: {}, igg: {} },
      rob_snapshot: { HFO: 500, MDO_MGO: 100 },
    },
    {
      id: 'r2',
      vessel_id: 'ship-test',
      voyage_number: 'VOY-2601',
      event_type: 'NOON',
      timestamp_utc: '2026-02-02T08:00:00Z',
      port_un_locode: null,
      distance_over_ground_nm: 200,
      steaming_hours: 16,
      cargo_carried_mt: 15000,
      fuel_consumed_by_consumer: { me: { HFO: 16 }, ae: { MDO_MGO: 2 }, boiler: { HFO: 1 }, igg: {} },
      rob_snapshot: { HFO: 483, MDO_MGO: 98 },
    },
    {
      id: 'r3',
      vessel_id: 'ship-test',
      voyage_number: 'VOY-2601',
      event_type: 'ARRIVAL',
      timestamp_utc: '2026-02-02T20:00:00Z',
      port_un_locode: 'DEHAM',
      distance_over_ground_nm: 120,
      steaming_hours: 12,
      cargo_carried_mt: 15000,
      fuel_consumed_by_consumer: { me: { HFO: 10 }, ae: { MDO_MGO: 1 }, boiler: {}, igg: {} },
      rob_snapshot: { HFO: 473, MDO_MGO: 97 },
    },
    // Port stay at DEHAM (with BDN +100 MT HFO on 02-03T10:00Z), closed by DEPARTURE for Outgoing-EEA (DEHAM -> LBBEY)
    {
      id: 'r4',
      vessel_id: 'ship-test',
      voyage_number: 'VOY-2602',
      event_type: 'DEPARTURE',
      timestamp_utc: '2026-02-04T08:00:00Z',
      port_un_locode: 'DEHAM',
      distance_over_ground_nm: 0,
      steaming_hours: 0,
      cargo_carried_mt: 18000,
      fuel_consumed_by_consumer: { me: {}, ae: { MDO_MGO: 4 }, boiler: { MDO_MGO: 1 }, igg: {} },
      rob_snapshot: { HFO: 573, MDO_MGO: 92 },
    },
    {
      id: 'r5',
      vessel_id: 'ship-test',
      voyage_number: 'VOY-2602',
      event_type: 'ARRIVAL',
      timestamp_utc: '2026-02-05T08:00:00Z',
      port_un_locode: 'LBBEY',
      distance_over_ground_nm: 300,
      steaming_hours: 24,
      cargo_carried_mt: 18000,
      fuel_consumed_by_consumer: { me: { HFO: 20 }, ae: { MDO_MGO: 2 }, boiler: {}, igg: {} },
      rob_snapshot: { HFO: 553, MDO_MGO: 90 },
    },
    // Port stay at LBBEY (Non-EEA), then Non-EEA leg LBBEY -> EGALY
    {
      id: 'r6',
      vessel_id: 'ship-test',
      voyage_number: 'VOY-2603',
      event_type: 'DEPARTURE',
      timestamp_utc: '2026-02-06T08:00:00Z',
      port_un_locode: 'LBBEY',
      distance_over_ground_nm: 0,
      steaming_hours: 0,
      cargo_carried_mt: 12000,
      fuel_consumed_by_consumer: { me: {}, ae: { MDO_MGO: 2 }, boiler: {}, igg: {} },
      rob_snapshot: { HFO: 553, MDO_MGO: 88 },
    },
    {
      id: 'r7',
      vessel_id: 'ship-test',
      voyage_number: 'VOY-2603',
      event_type: 'ARRIVAL',
      timestamp_utc: '2026-02-07T08:00:00Z',
      port_un_locode: 'EGALY',
      distance_over_ground_nm: 330,
      steaming_hours: 24,
      cargo_carried_mt: 12000,
      fuel_consumed_by_consumer: { me: { HFO: 18 }, ae: { MDO_MGO: 2 }, boiler: {}, igg: {} },
      rob_snapshot: { HFO: 535, MDO_MGO: 86 },
    },
  ];

  const result = calculateVesselEmissions(reports, bdns, sampleProfile);

  // Zero validation issues on clean balanced dataset
  assert.equal(result.validationIssues.length, 0);

  // Should produce 5 segments: Leg1 (INTRA_EEA), Port DEHAM (EEA), Leg2 (OUTGOING_EEA), Port LBBEY (NON_EEA), Leg3 (NON_EEA)
  assert.equal(result.segments.length, 5);

  const leg1 = result.segments.find((s) => s.voyageNumber === 'VOY-2601' && s.segmentType === 'VOYAGE_LEG')!;
  assert.equal(leg1.scope, 'INTRA_EEA');
  assert.equal(leg1.etsFactor, 1.0);
  assert.equal(leg1.distanceNm, 320);
  assert.equal(leg1.fuelTotalMt, 30); // 16+2+1+10+1
  assert.equal(leg1.transportWorkTnm, 15000 * 320);
  assert.equal(leg1.etsExposureCo2eMt, leg1.emissions.co2e_mt);

  const portDeham = result.segments.find((s) => s.segmentType === 'PORT_STAY' && s.fromPort === 'DEHAM')!;
  assert.equal(portDeham.isEuMrvApplicable, true);
  assert.equal(portDeham.etsFactor, 1.0);
  assert.equal(portDeham.fuelAtBerthMt, 5);
  assert.equal(portDeham.fuelAtSeaMt, 0);

  const leg2 = result.segments.find((s) => s.voyageNumber === 'VOY-2602' && s.segmentType === 'VOYAGE_LEG')!;
  assert.equal(leg2.scope, 'OUTGOING_EEA');
  assert.equal(leg2.etsFactor, 0.5);
  assert.ok(Math.abs(leg2.etsExposureCo2eMt - leg2.emissions.co2e_mt * 0.5) < 0.001);

  const leg3 = result.segments.find((s) => s.voyageNumber === 'VOY-2603' && s.segmentType === 'VOYAGE_LEG')!;
  assert.equal(leg3.scope, 'NON_EEA');
  assert.equal(leg3.isEuMrvApplicable, false);
  assert.equal(leg3.etsExposureCo2eMt, 0);

  // IMO DCS includes ALL voyages (30 + 5 + 22 + 2 + 20 = 79 MT, 320 + 300 + 330 = 950 NM)
  const dcs = result.imoDcsByYear[2026];
  assert.equal(dcs.totalFuelMt, 79);
  assert.equal(dcs.totalDistanceNm, 950);
  assert.equal(dcs.totalHoursUnderway, 76);

  // EU MRV includes ONLY Leg 1 (30 MT) + Port DEHAM (5 MT) + Leg 2 (22 MT) = 57 MT
  const mrv = result.euMrvByYear[2026];
  assert.equal(mrv.totalFuelMt, 57);
  assert.equal(mrv.fuelAtSeaMt, 52);
  assert.equal(mrv.fuelAtBerthMt, 5);
  assert.equal(mrv.totalDistanceNm, 620);

  // Verify exporters emit valid multi-sheet Excel XML, THETIS JSON & THETIS XML
  const xls = buildVerifierExcelWorkbookXml(sampleShip, sampleProfile, result, bdns, 2026);
  assert.ok(xls.includes('ss:Name="Voyage Summary"'));
  assert.ok(xls.includes('ss:Name="Port Stay Summary"'));
  assert.ok(xls.includes('ss:Name="BDN Log"'));

  const thetisJson = buildThetisMrvJson(sampleShip, sampleProfile, result, bdns, 2026);
  assert.equal(thetisJson.eu_mrv_annual_summary?.fuel_consumption_mt.total, 57);
  assert.equal(thetisJson.imo_dcs_seemp_part_ii_annual_summary?.total_fuel_oil_consumption_mt, 79);

  const thetisXml = buildThetisMrvXml(sampleShip, sampleProfile, result, bdns, 2026);
  assert.ok(thetisXml.includes('<ThetisMrvEmissionReport'));
  assert.ok(thetisXml.includes('<FuelTotalMT>57</FuelTotalMT>'));
});

test('Pre-verification sanity validator flags ROB variance (>1.5%), timeline overlap, gap, speed >26kn, ME zero-distance, and cargo > DWT', () => {
  const badReports: OperationalReport[] = [
    {
      id: 'bad-1',
      vessel_id: 'ship-test',
      voyage_number: 'VOY-ERR',
      event_type: 'DEPARTURE',
      timestamp_utc: '2026-03-01T10:00:00Z',
      port_un_locode: 'NLRTM',
      distance_over_ground_nm: 0,
      steaming_hours: 0,
      cargo_carried_mt: 25000, // > 22000 DWT!
      fuel_consumed_by_consumer: { me: {}, ae: {}, boiler: {}, igg: {} },
      rob_snapshot: { HFO: 500, MDO_MGO: 100 },
    },
    {
      id: 'bad-2',
      vessel_id: 'ship-test',
      voyage_number: 'VOY-ERR',
      event_type: 'NOON',
      timestamp_utc: '2026-03-01T10:00:00Z', // Duplicate/overlap timestamp!
      port_un_locode: null,
      distance_over_ground_nm: 300,
      steaming_hours: 10, // 30 knots (> 26 kn)!
      cargo_carried_mt: 18000,
      fuel_consumed_by_consumer: { me: { HFO: 10 }, ae: {}, boiler: {}, igg: {} },
      rob_snapshot: { HFO: 450, MDO_MGO: 100 }, // Expected 490 -> 8% variance (> 1.5%)!
    },
    {
      id: 'bad-3',
      vessel_id: 'ship-test',
      voyage_number: 'VOY-ERR',
      event_type: 'NOON',
      timestamp_utc: '2026-03-03T12:00:00Z', // 50h gap (> 30h)!
      port_un_locode: null,
      distance_over_ground_nm: 0, // Zero distance with ME > 0 on NOON!
      steaming_hours: 24,
      cargo_carried_mt: 18000,
      fuel_consumed_by_consumer: { me: { HFO: 5 }, ae: {}, boiler: {}, igg: {} },
      rob_snapshot: { HFO: 445, MDO_MGO: 100 },
    },
  ];

  const issues = validateLogs(badReports, [], sampleProfile);
  const codes = new Set(issues.map((i) => i.code));

  assert.ok(codes.has('CARGO_EXCEEDS_DWT'));
  assert.ok(codes.has('TIMELINE_OVERLAP'));
  assert.ok(codes.has('SPEED_PLAUSIBILITY'));
  assert.ok(codes.has('ROB_MASS_BALANCE'));
  assert.ok(codes.has('TIMELINE_GAP'));
  assert.ok(codes.has('ME_CONSUMPTION_ZERO_DISTANCE'));
});
