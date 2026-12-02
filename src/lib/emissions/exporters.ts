import {
  BunkerDeliveryNote,
  EmissionsCalculationResult,
  Ship,
  VesselEmissionProfile,
} from '../../types/vessel';
import { FUEL_GRADES, roundNum } from './calculator';

function escapeXml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function xmlCell(value: string | number | null | undefined, styleId?: string): string {
  const styleAttr = styleId ? ` ss:StyleID="${styleId}"` : '';
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `<Cell${styleAttr}><Data ss:Type="Number">${value}</Data></Cell>`;
  }
  return `<Cell${styleAttr}><Data ss:Type="String">${escapeXml(value ?? '')}</Data></Cell>`;
}

/**
 * Generates an Excel-compatible SpreadsheetML (.xls) Verifier Report containing 3 native worksheets:
 * 1) Voyage Summary
 * 2) Port Stay Summary
 * 3) BDN Log
 */
export function buildVerifierExcelWorkbookXml(
  ship: Ship,
  profile: VesselEmissionProfile,
  calc: EmissionsCalculationResult,
  bdns: BunkerDeliveryNote[],
  year: number
): string {
  const yearSegments = calc.segments.filter((s) => s.year === year);
  const voyages = yearSegments.filter((s) => s.segmentType === 'VOYAGE_LEG');
  const portStays = yearSegments.filter((s) => s.segmentType === 'PORT_STAY');
  const yearBdns = bdns.filter((b) => new Date(b.bunkering_date_utc).getUTCFullYear() === year);

  const buildSheet = (name: string, headers: string[], rows: Array<Array<string | number>>) => {
    const headerRow = `<Row ss:StyleID="Header">${headers
      .map((h) => xmlCell(h, 'Header'))
      .join('')}</Row>`;
    const dataRows = rows
      .map((r) => `<Row>${r.map((cell) => xmlCell(cell)).join('')}</Row>`)
      .join('\n      ');
    return `  <Worksheet ss:Name="${escapeXml(name)}">
    <Table>
      ${headerRow}
      ${dataRows}
    </Table>
  </Worksheet>`;
  };

  const voyageHeaders = [
    'Voyage No.',
    'Departure Port (UN/LOCODE)',
    'Arrival Port (UN/LOCODE)',
    'Departure UTC',
    'Arrival UTC',
    'EU MRV Scope',
    'ETS Factor (%)',
    'Distance (NM)',
    'Steaming Hours',
    'Cargo Carried (MT)',
    'Transport Work (t·nm)',
    'Total Fuel (MT)',
    'HFO (MT)',
    'LFO (MT)',
    'MDO/MGO (MT)',
    'LNG (MT)',
    'Biofuel (MT)',
    'Methanol (MT)',
    'ME Fuel (MT)',
    'AE Fuel (MT)',
    'Boiler Fuel (MT)',
    'IGG Fuel (MT)',
    'CO2 (MT)',
    'CH4 (MT)',
    'N2O (MT)',
    'CO2e AR5 (MT)',
    'EU ETS Liability (EUA MT)',
    'g Fuel / t·nm',
    'g CO2 / t·nm',
    'Validation Status',
  ];

  const voyageRows = voyages.map((v) => [
    v.voyageNumber,
    v.fromPort,
    v.toPort,
    v.startUtc,
    v.endUtc,
    v.scope,
    Math.round(v.etsFactor * 100),
    v.distanceNm,
    v.hours,
    v.cargoCarriedMt,
    v.transportWorkTnm,
    v.fuelTotalMt,
    v.fuelByGrade.HFO,
    v.fuelByGrade.LFO,
    v.fuelByGrade.MDO_MGO,
    v.fuelByGrade.LNG,
    v.fuelByGrade.BIOFUEL,
    v.fuelByGrade.METHANOL,
    v.fuelByConsumer.me,
    v.fuelByConsumer.ae,
    v.fuelByConsumer.boiler,
    v.fuelByConsumer.igg,
    v.emissions.co2_mt,
    v.emissions.ch4_mt,
    v.emissions.n2o_mt,
    v.emissions.co2e_mt,
    v.etsExposureCo2eMt,
    v.gFuelPerTnm ?? '',
    v.gCo2PerTnm ?? '',
    v.validationStatus,
  ]);

  const portHeaders = [
    'Voyage No.',
    'Port (UN/LOCODE)',
    'Port Name',
    'Arrival UTC',
    'Departure UTC',
    'EU MRV Scope',
    'ETS Factor (%)',
    'Hours At Berth',
    'Total Fuel At Berth (MT)',
    'HFO (MT)',
    'LFO (MT)',
    'MDO/MGO (MT)',
    'LNG (MT)',
    'AE Fuel (MT)',
    'Boiler Fuel (MT)',
    'CO2 (MT)',
    'CH4 (MT)',
    'N2O (MT)',
    'CO2e AR5 (MT)',
    'EU ETS Liability (EUA MT)',
    'Validation Status',
  ];

  const portRows = portStays.map((p) => [
    p.voyageNumber,
    p.fromPort,
    p.fromPortName,
    p.startUtc,
    p.endUtc,
    p.scope,
    Math.round(p.etsFactor * 100),
    p.hours,
    p.fuelAtBerthMt,
    p.fuelByGrade.HFO,
    p.fuelByGrade.LFO,
    p.fuelByGrade.MDO_MGO,
    p.fuelByGrade.LNG,
    p.fuelByConsumer.ae,
    p.fuelByConsumer.boiler,
    p.emissions.co2_mt,
    p.emissions.ch4_mt,
    p.emissions.n2o_mt,
    p.emissions.co2e_mt,
    p.etsExposureCo2eMt,
    p.validationStatus,
  ]);

  const bdnHeaders = [
    'BDN Number',
    'Bunkering Date (UTC)',
    'Port (UN/LOCODE)',
    'Fuel Grade',
    'Mass (MT)',
    'Density (kg/m3)',
    'Sulfur (% m/m)',
    'LCV (MJ/kg)',
    'Custom EF CO2',
    'Custom EF CH4',
    'Custom EF N2O',
    'Supplier',
    'Remarks',
  ];

  const bdnRows = yearBdns.map((b) => [
    b.bdn_number,
    b.bunkering_date_utc,
    b.port_un_locode,
    b.fuel_grade,
    b.mass_mt,
    b.density_kg_m3,
    b.sulfur_percent,
    b.lcv_mj_kg,
    b.custom_ef_co2 ?? '',
    b.custom_ef_ch4 ?? '',
    b.custom_ef_n2o ?? '',
    b.supplier ?? '',
    b.remarks ?? '',
  ]);

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <DocumentProperties xmlns="urn:schemas-microsoft-com:office:office">
    <Title>Taneet EU MRV &amp; IMO DCS Verifier Report - ${escapeXml(ship.name)} (${escapeXml(profile.imo_number)}) ${year}</Title>
    <Author>Taneet by Mozuk Marine</Author>
  </DocumentProperties>
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Font ss:FontName="Calibri" ss:Size="10"/>
    </Style>
    <Style ss:ID="Header">
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#28ADA4" ss:Pattern="Solid"/>
    </Style>
  </Styles>
${buildSheet('Voyage Summary', voyageHeaders, voyageRows)}
${buildSheet('Port Stay Summary', portHeaders, portRows)}
${buildSheet('BDN Log', bdnHeaders, bdnRows)}
</Workbook>`;
}

/**
 * Generates a flat CSV of the Voyage & Port Stay Ledger for a reporting year.
 */
export function buildLedgerCsv(calc: EmissionsCalculationResult, year: number): string {
  const headers = [
    'Segment Type',
    'Voyage No.',
    'From Port',
    'To Port',
    'Start UTC',
    'End UTC',
    'Scope',
    'ETS Factor',
    'Distance (NM)',
    'Hours',
    'Cargo (MT)',
    'Transport Work (t·nm)',
    'Fuel Total (MT)',
    'CO2 (MT)',
    'CH4 (MT)',
    'N2O (MT)',
    'CO2e AR5 (MT)',
    'ETS Exposure (EUA MT)',
    'g Fuel / t·nm',
    'g CO2 / t·nm',
    'Validation Status',
  ];

  const rows = calc.segments
    .filter((s) => s.year === year)
    .map((s) => [
      s.segmentType,
      s.voyageNumber,
      s.fromPort,
      s.toPort,
      s.startUtc,
      s.endUtc,
      s.scope,
      s.etsFactor,
      s.distanceNm,
      s.hours,
      s.cargoCarriedMt,
      s.transportWorkTnm,
      s.fuelTotalMt,
      s.emissions.co2_mt,
      s.emissions.ch4_mt,
      s.emissions.n2o_mt,
      s.emissions.co2e_mt,
      s.etsExposureCo2eMt,
      s.gFuelPerTnm ?? '',
      s.gCo2PerTnm ?? '',
      s.validationStatus,
    ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

/**
 * Generates structured THETIS-MRV compliant JSON ready for verifier upload.
 */
export function buildThetisMrvJson(
  ship: Ship,
  profile: VesselEmissionProfile,
  calc: EmissionsCalculationResult,
  bdns: BunkerDeliveryNote[],
  year: number
) {
  const mrv = calc.euMrvByYear[year];
  const dcs = calc.imoDcsByYear[year];
  const yearSegments = calc.segments.filter((s) => s.year === year);
  const yearMrvSegments = yearSegments.filter((s) => s.isEuMrvApplicable);
  const yearBdns = bdns.filter((b) => new Date(b.bunkering_date_utc).getUTCFullYear() === year);

  return {
    schema: 'THETIS-MRV-EMISSIONS-REPORT-V2',
    regulation: 'Regulation (EU) 2015/757 as amended by Regulation (EU) 2023/957 & EU ETS Directive 2003/87/EC',
    generated_at_utc: new Date().toISOString(),
    reporting_period_year: year,
    vessel_particulars: {
      imo_number: profile.imo_number.replace(/\D/g, '') || profile.imo_number,
      vessel_name: ship.name,
      ship_type: profile.ship_type,
      flag_state: ship.flag || 'Unspecified',
      classification_society: ship.classification || 'Unspecified',
      gross_tonnage: profile.gross_tonnage,
      net_tonnage: profile.net_tonnage,
      deadweight_tonnage: profile.deadweight_tonnage,
      eedi_eexi_g_co2_per_t_nm: profile.eedi_eexi_value ?? null,
      monitoring_method: profile.monitoring_method,
      lng_methane_slip_percent: profile.lng_methane_slip_percent ?? 0,
    },
    eu_mrv_annual_summary: mrv
      ? {
          voyages_in_scope: mrv.totalVoyagesCount,
          eea_port_stays: mrv.totalPortStaysCount,
          distance_travelled_nm: mrv.totalDistanceNm,
          hours_at_sea: mrv.totalHoursAtSea,
          hours_at_berth: mrv.totalHoursAtBerth,
          transport_work_t_nm: mrv.totalTransportWorkTnm,
          fuel_consumption_mt: {
            total: mrv.totalFuelMt,
            at_sea: mrv.fuelAtSeaMt,
            at_berth: mrv.fuelAtBerthMt,
            by_fuel_grade: mrv.fuelByGrade,
            by_consumer: mrv.fuelByConsumer,
          },
          ghg_emissions_mt: {
            total: mrv.emissions,
            at_sea: mrv.emissionsAtSea,
            at_berth: mrv.emissionsAtBerth,
            gwp_basis: 'IPCC AR5 100-year (CO2=1, CH4=28, N2O=265)',
          },
          eu_ets_surrender_obligation_eua_mt: mrv.euEtsSurrenderCo2eMt,
          energy_efficiency: {
            avg_g_fuel_per_t_nm: mrv.avgGFuelPerTnm,
            avg_g_co2_per_t_nm: mrv.avgGCo2PerTnm,
          },
        }
      : null,
    imo_dcs_seemp_part_ii_annual_summary: dcs
      ? {
          total_distance_over_ground_nm: dcs.totalDistanceNm,
          total_hours_underway: dcs.totalHoursUnderway,
          total_fuel_oil_consumption_mt: dcs.totalFuelMt,
          fuel_consumption_by_grade_mt: dcs.fuelByGrade,
          total_ghg_emissions_mt: dcs.totalEmissions,
          total_transport_work_t_nm: dcs.totalTransportWorkTnm,
          avg_g_co2_per_t_nm: dcs.avgGCo2PerTnm,
        }
      : null,
    mrv_voyages_and_port_stays: yearMrvSegments.map((s) => ({
      segment_id: s.id,
      type: s.segmentType,
      voyage_number: s.voyageNumber,
      from_port_un_locode: s.fromPort,
      to_port_un_locode: s.toPort,
      start_utc: s.startUtc,
      end_utc: s.endUtc,
      scope: s.scope,
      eu_ets_factor: s.etsFactor,
      distance_nm: s.distanceNm,
      hours: s.hours,
      cargo_carried_mt: s.cargoCarriedMt,
      transport_work_t_nm: s.transportWorkTnm,
      fuel_total_mt: s.fuelTotalMt,
      fuel_by_grade_mt: s.fuelByGrade,
      fuel_by_consumer_mt: s.fuelByConsumer,
      emissions_mt: s.emissions,
      eu_ets_exposure_co2e_mt: s.etsExposureCo2eMt,
      validation_status: s.validationStatus,
      validation_issues: s.validationIssues.map((i) => ({
        code: i.code,
        severity: i.severity,
        message: i.message,
      })),
    })),
    bunker_delivery_notes: yearBdns,
    pre_verification_status: {
      total_issues: calc.validationIssues.filter(
        (i) => new Date(i.timestampUtc).getUTCFullYear() === year
      ).length,
      verified_ready:
        calc.validationIssues.filter((i) => new Date(i.timestampUtc).getUTCFullYear() === year)
          .length === 0,
    },
  };
}

/**
 * Generates structured THETIS-MRV compliant XML ready for verifier upload.
 */
export function buildThetisMrvXml(
  ship: Ship,
  profile: VesselEmissionProfile,
  calc: EmissionsCalculationResult,
  bdns: BunkerDeliveryNote[],
  year: number
): string {
  const mrv = calc.euMrvByYear[year];
  const dcs = calc.imoDcsByYear[year];
  const mrvSegments = calc.segments.filter((s) => s.year === year && s.isEuMrvApplicable);
  const yearBdns = bdns.filter((b) => new Date(b.bunkering_date_utc).getUTCFullYear() === year);

  const fuelGradeXml = (map: Record<string, number> | undefined) =>
    FUEL_GRADES.map(
      (g) => `      <FuelGrade code="${g}" massMT="${roundNum(map?.[g] ?? 0, 3)}" />`
    ).join('\n');

  const segmentsXml = mrvSegments
    .map(
      (s) => `    <Segment id="${escapeXml(s.id)}" type="${s.segmentType}" voyage="${escapeXml(s.voyageNumber)}" scope="${s.scope}" etsFactor="${s.etsFactor}">
      <FromPort>${escapeXml(s.fromPort)}</FromPort>
      <ToPort>${escapeXml(s.toPort)}</ToPort>
      <StartUTC>${escapeXml(s.startUtc)}</StartUTC>
      <EndUTC>${escapeXml(s.endUtc)}</EndUTC>
      <DistanceNM>${s.distanceNm}</DistanceNM>
      <Hours>${s.hours}</Hours>
      <CargoMT>${s.cargoCarriedMt}</CargoMT>
      <TransportWorkTNM>${s.transportWorkTnm}</TransportWorkTNM>
      <FuelTotalMT>${s.fuelTotalMt}</FuelTotalMT>
      <Emissions CO2_MT="${s.emissions.co2_mt}" CH4_MT="${s.emissions.ch4_mt}" N2O_MT="${s.emissions.n2o_mt}" CO2e_MT="${s.emissions.co2e_mt}" />
      <EuEtsExposureCO2eMT>${s.etsExposureCo2eMt}</EuEtsExposureCO2eMT>
      <ValidationStatus>${s.validationStatus}</ValidationStatus>
    </Segment>`
    )
    .join('\n');

  const bdnsXml = yearBdns
    .map(
      (b) => `    <BDN number="${escapeXml(b.bdn_number)}" dateUTC="${escapeXml(b.bunkering_date_utc)}" port="${escapeXml(b.port_un_locode)}" grade="${b.fuel_grade}" massMT="${b.mass_mt}" densityKgM3="${b.density_kg_m3}" sulfurPct="${b.sulfur_percent}" lcvMjKg="${b.lcv_mj_kg}" />`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<ThetisMrvEmissionReport xmlns="urn:eu:emsa:thetis:mrv:v2" reportingYear="${year}" generatedAtUTC="${escapeXml(new Date().toISOString())}">
  <VesselParticulars>
    <ImoNumber>${escapeXml(profile.imo_number.replace(/\D/g, '') || profile.imo_number)}</ImoNumber>
    <VesselName>${escapeXml(ship.name)}</VesselName>
    <ShipType>${escapeXml(profile.ship_type)}</ShipType>
    <GrossTonnage>${profile.gross_tonnage}</GrossTonnage>
    <NetTonnage>${profile.net_tonnage}</NetTonnage>
    <DeadweightTonnage>${profile.deadweight_tonnage}</DeadweightTonnage>
    <EediEexiValue>${profile.eedi_eexi_value ?? ''}</EediEexiValue>
    <MonitoringMethod>${profile.monitoring_method}</MonitoringMethod>
    <LngMethaneSlipPercent>${profile.lng_methane_slip_percent ?? 0}</LngMethaneSlipPercent>
  </VesselParticulars>
  <EuMrvAnnualSummary>
    <VoyagesInScope>${mrv?.totalVoyagesCount ?? 0}</VoyagesInScope>
    <EeaPortStays>${mrv?.totalPortStaysCount ?? 0}</EeaPortStays>
    <DistanceNM>${mrv?.totalDistanceNm ?? 0}</DistanceNM>
    <HoursAtSea>${mrv?.totalHoursAtSea ?? 0}</HoursAtSea>
    <HoursAtBerth>${mrv?.totalHoursAtBerth ?? 0}</HoursAtBerth>
    <TransportWorkTNM>${mrv?.totalTransportWorkTnm ?? 0}</TransportWorkTNM>
    <FuelTotalMT>${mrv?.totalFuelMt ?? 0}</FuelTotalMT>
    <FuelAtSeaMT>${mrv?.fuelAtSeaMt ?? 0}</FuelAtSeaMT>
    <FuelAtBerthMT>${mrv?.fuelAtBerthMt ?? 0}</FuelAtBerthMT>
    <FuelByGrade>
${fuelGradeXml(mrv?.fuelByGrade)}
    </FuelByGrade>
    <EmissionsTotal CO2_MT="${mrv?.emissions.co2_mt ?? 0}" CH4_MT="${mrv?.emissions.ch4_mt ?? 0}" N2O_MT="${mrv?.emissions.n2o_mt ?? 0}" CO2e_MT="${mrv?.emissions.co2e_mt ?? 0}" />
    <EuEtsSurrenderObligationEuaMT>${mrv?.euEtsSurrenderCo2eMt ?? 0}</EuEtsSurrenderObligationEuaMT>
    <CarbonIntensity gFuelPerTnm="${mrv?.avgGFuelPerTnm ?? ''}" gCo2PerTnm="${mrv?.avgGCo2PerTnm ?? ''}" />
  </EuMrvAnnualSummary>
  <ImoDcsSeempPartIIAnnualSummary>
    <TotalDistanceOverGroundNM>${dcs?.totalDistanceNm ?? 0}</TotalDistanceOverGroundNM>
    <TotalHoursUnderway>${dcs?.totalHoursUnderway ?? 0}</TotalHoursUnderway>
    <TotalFuelOilConsumptionMT>${dcs?.totalFuelMt ?? 0}</TotalFuelOilConsumptionMT>
    <FuelByGrade>
${fuelGradeXml(dcs?.fuelByGrade)}
    </FuelByGrade>
    <TotalEmissions CO2_MT="${dcs?.totalEmissions.co2_mt ?? 0}" CH4_MT="${dcs?.totalEmissions.ch4_mt ?? 0}" N2O_MT="${dcs?.totalEmissions.n2o_mt ?? 0}" CO2e_MT="${dcs?.totalEmissions.co2e_mt ?? 0}" />
  </ImoDcsSeempPartIIAnnualSummary>
  <MrvVoyagesAndPortStays>
${segmentsXml}
  </MrvVoyagesAndPortStays>
  <BunkerDeliveryNotes>
${bdnsXml}
  </BunkerDeliveryNotes>
</ThetisMrvEmissionReport>`;
}

/**
 * Triggers a browser file download with the specified MIME type and filename.
 */
export function triggerFileDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 150);
}
