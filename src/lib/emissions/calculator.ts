import {
  BunkerDeliveryNote,
  ConsumerKey,
  EmissionsBreakdown,
  EmissionsCalculationResult,
  EuMrvAnnualSummary,
  EuMrvScope,
  FuelByGrade,
  FuelConsumedByConsumer,
  FuelGrade,
  ImoDcsAnnualSummary,
  LedgerSegment,
  OperationalReport,
  Ship,
  ValidationIssue,
  VesselEmissionProfile,
} from '../../types/vessel';
import { getPortByLocode, getPortDisplayName, isEeaPort } from './ports';

export const FUEL_GRADES: FuelGrade[] = [
  'HFO',
  'LFO',
  'MDO_MGO',
  'LNG',
  'BIOFUEL',
  'METHANOL',
];

export const CONSUMER_KEYS: ConsumerKey[] = ['me', 'ae', 'boiler', 'igg'];

export const FUEL_GRADE_LABELS: Record<FuelGrade, string> = {
  HFO: 'HFO (Heavy Fuel Oil)',
  LFO: 'LFO (Light Fuel Oil)',
  MDO_MGO: 'MDO / MGO (Diesel / Gas Oil)',
  LNG: 'LNG (Liquefied Natural Gas)',
  BIOFUEL: 'Biofuel (FAME / HVO)',
  METHANOL: 'Methanol',
};

export const CONSUMER_LABELS: Record<ConsumerKey, string> = {
  me: 'Main Engine (ME)',
  ae: 'Aux Engines (AE)',
  boiler: 'Boilers',
  igg: 'Inert Gas Gen (IGG)',
};

export interface EmissionFactorSet {
  co2: number; // t CO2 / t fuel
  ch4: number; // t CH4 / t fuel
  n2o: number; // t N2O / t fuel
}

/**
 * Default Emission Factors per Regulation (EU) 2015/757, (EU) 2023/957 & IPCC AR5.
 */
export const DEFAULT_EMISSION_FACTORS: Record<FuelGrade, EmissionFactorSet> = {
  HFO: { co2: 3.114, ch4: 0.00005, n2o: 0.00018 },
  LFO: { co2: 3.151, ch4: 0.00005, n2o: 0.00018 },
  MDO_MGO: { co2: 3.206, ch4: 0.00005, n2o: 0.00018 },
  LNG: { co2: 2.750, ch4: 0.00005, n2o: 0.00011 },
  BIOFUEL: { co2: 2.834, ch4: 0.00005, n2o: 0.00018 },
  METHANOL: { co2: 1.375, ch4: 0.00005, n2o: 0.00018 },
};

/**
 * IPCC AR5 100-year Global Warming Potential (GWP100) multipliers.
 */
export const GWP_AR5 = {
  CO2: 1,
  CH4: 28,
  N2O: 265,
} as const;

export const MAX_PLAUSIBLE_SPEED_KNOTS = 26;
export const ROB_VARIANCE_TOLERANCE_RATIO = 0.015; // 1.5%
export const MAX_AT_SEA_REPORT_GAP_HOURS = 30;

export function createEmptyFuelByGrade(): Record<FuelGrade, number> {
  return {
    HFO: 0,
    LFO: 0,
    MDO_MGO: 0,
    LNG: 0,
    BIOFUEL: 0,
    METHANOL: 0,
  };
}

export function createEmptyFuelByConsumer(): Record<ConsumerKey, number> {
  return {
    me: 0,
    ae: 0,
    boiler: 0,
    igg: 0,
  };
}

export function createEmptyEmissions(): EmissionsBreakdown {
  return {
    co2_mt: 0,
    ch4_mt: 0,
    n2o_mt: 0,
    co2e_mt: 0,
  };
}

export function roundNum(val: number, decimals = 3): number {
  const factor = Math.pow(10, decimals);
  return Math.round((val + Number.EPSILON) * factor) / factor;
}

/**
 * Builds a default VesselEmissionProfile from existing Ship metadata when none is explicitly configured.
 */
export function getDefaultEmissionProfile(ship: Ship): VesselEmissionProfile {
  if (ship.emissionProfile) return ship.emissionProfile;
  const gt = ship.grossTonnage || 25000;
  return {
    vessel_id: ship.id,
    imo_number: ship.imo,
    ship_type: ship.type || 'General Cargo Ship',
    gross_tonnage: gt,
    net_tonnage: Math.round(gt * 0.56),
    deadweight_tonnage: Math.round(gt * 1.45),
    eedi_eexi_value: 11.4,
    monitoring_method: 'BDN_STOCKTAKE',
    lng_methane_slip_percent: 0,
    initial_rob: {
      HFO: 450,
      MDO_MGO: 120,
    },
  };
}

/**
 * Sums fuel consumption across all consumers (ME, AE, Boiler, IGG) by fuel grade.
 */
export function sumFuelConsumedByGrade(
  byConsumer: FuelConsumedByConsumer
): Record<FuelGrade, number> {
  const totals = createEmptyFuelByGrade();
  for (const consumer of CONSUMER_KEYS) {
    const consumerMap = byConsumer?.[consumer];
    if (!consumerMap) continue;
    for (const grade of FUEL_GRADES) {
      const amount = Number(consumerMap[grade] || 0);
      if (Number.isFinite(amount) && amount > 0) {
        totals[grade] += amount;
      }
    }
  }
  return totals;
}

/**
 * Sums total fuel consumption per consumer (ME, AE, Boiler, IGG) across all fuel grades.
 */
export function sumFuelByConsumer(
  byConsumer: FuelConsumedByConsumer
): Record<ConsumerKey, number> {
  const totals = createEmptyFuelByConsumer();
  for (const consumer of CONSUMER_KEYS) {
    const consumerMap = byConsumer?.[consumer];
    if (!consumerMap) continue;
    for (const grade of FUEL_GRADES) {
      const amount = Number(consumerMap[grade] || 0);
      if (Number.isFinite(amount) && amount > 0) {
        totals[consumer] += amount;
      }
    }
  }
  return totals;
}

/**
 * Resolves effective emission factors for a given fuel grade at a timestamp,
 * honoring certified BDN overrides (e.g. biofuel blends) and LNG methane slip %.
 */
export function resolveEmissionFactors(
  grade: FuelGrade,
  profile?: VesselEmissionProfile,
  bdns: BunkerDeliveryNote[] = [],
  asOfTimestampUtc?: string
): { co2: number; ch4: number; n2o: number; cSlip: number } {
  const defaults = DEFAULT_EMISSION_FACTORS[grade];
  let co2 = defaults.co2;
  let ch4 = defaults.ch4;
  let n2o = defaults.n2o;

  const asOfMs = asOfTimestampUtc ? Date.parse(asOfTimestampUtc) : Number.POSITIVE_INFINITY;
  const applicableBdns = bdns
    .filter((b) => {
      if (b.fuel_grade !== grade) return false;
      const bdnMs = Date.parse(b.bunkering_date_utc);
      return Number.isFinite(bdnMs) ? bdnMs <= asOfMs : true;
    })
    .sort((a, b) => Date.parse(b.bunkering_date_utc) - Date.parse(a.bunkering_date_utc));

  const latestBdn = applicableBdns[0];
  if (latestBdn) {
    if (latestBdn.custom_ef_co2 !== undefined && latestBdn.custom_ef_co2 !== null) {
      co2 = latestBdn.custom_ef_co2;
    }
    if (latestBdn.custom_ef_ch4 !== undefined && latestBdn.custom_ef_ch4 !== null) {
      ch4 = latestBdn.custom_ef_ch4;
    }
    if (latestBdn.custom_ef_n2o !== undefined && latestBdn.custom_ef_n2o !== null) {
      n2o = latestBdn.custom_ef_n2o;
    }
  }

  const cSlip =
    grade === 'LNG' && profile?.lng_methane_slip_percent && profile.lng_methane_slip_percent > 0
      ? Math.min(Math.max(profile.lng_methane_slip_percent / 100, 0), 1)
      : 0;

  return { co2, ch4, n2o, cSlip };
}

/**
 * Calculates CO2, CH4, N2O, and AR5 CO2e (in metric tonnes) for a fuel consumption map.
 */
export function calculateEmissionsForFuelMap(
  fuelByGrade: FuelByGrade,
  profile?: VesselEmissionProfile,
  bdns: BunkerDeliveryNote[] = [],
  asOfTimestampUtc?: string
): EmissionsBreakdown {
  let co2 = 0;
  let ch4 = 0;
  let n2o = 0;

  for (const grade of FUEL_GRADES) {
    const massMt = Number(fuelByGrade[grade] || 0);
    if (!Number.isFinite(massMt) || massMt <= 0) continue;

    const { co2: efCo2, ch4: efCh4, n2o: efN2o, cSlip } = resolveEmissionFactors(
      grade,
      profile,
      bdns,
      asOfTimestampUtc
    );

    if (grade === 'LNG' && cSlip > 0) {
      // EU MRV Reg. 2023/957: unburnt slip contributes directly to CH4, combusted fraction (1 - C_slip) produces CO2/CH4/N2O
      co2 += massMt * (1 - cSlip) * efCo2;
      ch4 += massMt * ((1 - cSlip) * efCh4 + cSlip);
      n2o += massMt * (1 - cSlip) * efN2o;
    } else {
      co2 += massMt * efCo2;
      ch4 += massMt * efCh4;
      n2o += massMt * efN2o;
    }
  }

  const co2e = co2 * GWP_AR5.CO2 + ch4 * GWP_AR5.CH4 + n2o * GWP_AR5.N2O;

  return {
    co2_mt: roundNum(co2, 4),
    ch4_mt: roundNum(ch4, 6),
    n2o_mt: roundNum(n2o, 6),
    co2e_mt: roundNum(co2e, 4),
  };
}

export function addEmissions(a: EmissionsBreakdown, b: EmissionsBreakdown): EmissionsBreakdown {
  return {
    co2_mt: roundNum(a.co2_mt + b.co2_mt, 4),
    ch4_mt: roundNum(a.ch4_mt + b.ch4_mt, 6),
    n2o_mt: roundNum(a.n2o_mt + b.n2o_mt, 6),
    co2e_mt: roundNum(a.co2e_mt + b.co2e_mt, 4),
  };
}

/**
 * Classifies a voyage leg (Departure port -> Arrival port) under EU MRV & EU ETS rules.
 * - INTRA_EEA: EEA -> EEA (100% EU ETS)
 * - INCOMING_EEA: Non-EEA -> EEA (50% EU ETS)
 * - OUTGOING_EEA: EEA -> Non-EEA (50% EU ETS)
 * - NON_EEA: Non-EEA -> Non-EEA (0% EU ETS)
 */
export function classifyVoyageScope(
  fromLocode?: string | null,
  toLocode?: string | null
): { scope: EuMrvScope; isEuMrvApplicable: boolean; etsFactor: number } {
  const fromEea = isEeaPort(fromLocode);
  const toEea = isEeaPort(toLocode);

  if (fromEea && toEea) {
    return { scope: 'INTRA_EEA', isEuMrvApplicable: true, etsFactor: 1.0 };
  }
  if (!fromEea && toEea) {
    return { scope: 'INCOMING_EEA', isEuMrvApplicable: true, etsFactor: 0.5 };
  }
  if (fromEea && !toEea) {
    return { scope: 'OUTGOING_EEA', isEuMrvApplicable: true, etsFactor: 0.5 };
  }
  return { scope: 'NON_EEA', isEuMrvApplicable: false, etsFactor: 0.0 };
}

/**
 * Classifies a port stay under EU MRV & EU ETS rules.
 * Emissions at berth in an EEA port carry 100% EU ETS surrender liability.
 */
export function classifyPortStayScope(
  portLocode?: string | null
): { scope: EuMrvScope; isEuMrvApplicable: boolean; etsFactor: number } {
  if (isEeaPort(portLocode)) {
    return { scope: 'INTRA_EEA', isEuMrvApplicable: true, etsFactor: 1.0 };
  }
  return { scope: 'NON_EEA', isEuMrvApplicable: false, etsFactor: 0.0 };
}

/**
 * Computes expected ROB for a candidate new report given previous ROB, BDNs in interval, and fuel consumed.
 */
export function computeExpectedRob(
  previousRob: FuelByGrade,
  bdns: BunkerDeliveryNote[],
  prevTimestampUtc: string | null,
  currentTimestampUtc: string,
  consumedByConsumer: FuelConsumedByConsumer
): {
  expectedRob: Record<FuelGrade, number>;
  bunkeredInWindow: Record<FuelGrade, number>;
  consumedByGrade: Record<FuelGrade, number>;
} {
  const prevMs = prevTimestampUtc ? Date.parse(prevTimestampUtc) : Number.NEGATIVE_INFINITY;
  const currMs = Date.parse(currentTimestampUtc);
  const bunkered = createEmptyFuelByGrade();

  for (const bdn of bdns) {
    const bdnMs = Date.parse(bdn.bunkering_date_utc);
    if (!Number.isFinite(bdnMs) || !Number.isFinite(currMs)) continue;
    if (bdnMs > prevMs && bdnMs <= currMs) {
      bunkered[bdn.fuel_grade] += Number(bdn.mass_mt || 0);
    }
  }

  const consumed = sumFuelConsumedByGrade(consumedByConsumer);
  const expectedRob = createEmptyFuelByGrade();

  for (const grade of FUEL_GRADES) {
    const prev = Number(previousRob[grade] || 0);
    expectedRob[grade] = roundNum(Math.max(0, prev + bunkered[grade] - consumed[grade]), 3);
  }

  return { expectedRob, bunkeredInWindow: bunkered, consumedByGrade: consumed };
}

/**
 * Pre-Verification Sanity Validator (`validateLogs`):
 * Checks ROB mass balance (>1.5% variance), timeline continuity (overlaps & gaps),
 * average speed plausibility (>26 kn), ME fuel consumption at zero distance without
 * anchoring/maneuvering flag, and cargo vs DWT limit.
 */
export function validateLogs(
  reports: OperationalReport[],
  bdns: BunkerDeliveryNote[],
  profile: VesselEmissionProfile
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (reports.length === 0) return issues;

  // Keep chronological order while detecting any timestamp overlaps/reversals in input
  const sorted = [...reports].sort(
    (a, b) => Date.parse(a.timestamp_utc) - Date.parse(b.timestamp_utc)
  );

  // Also check exact timestamp duplicates/overlaps directly
  const seenTimestamps = new Set<number>();

  let prevRob: FuelByGrade = { ...(profile.initial_rob || {}) };
  let prevReport: OperationalReport | null = null;
  let inPort = true;

  for (const report of sorted) {
    const currMs = Date.parse(report.timestamp_utc);
    const prevMs = prevReport ? Date.parse(prevReport.timestamp_utc) : null;

    // 1. Timeline Continuity Checks
    if (!Number.isFinite(currMs)) {
      issues.push({
        id: `val-${report.id}-invalid-ts`,
        reportId: report.id,
        voyageNumber: report.voyage_number,
        timestampUtc: report.timestamp_utc,
        code: 'TIMELINE_OVERLAP',
        severity: 'error',
        message: `Invalid UTC timestamp "${report.timestamp_utc}" on ${report.event_type} report.`,
      });
    } else {
      if (seenTimestamps.has(currMs) || (prevMs !== null && currMs <= prevMs)) {
        issues.push({
          id: `val-${report.id}-overlap`,
          reportId: report.id,
          voyageNumber: report.voyage_number,
          timestampUtc: report.timestamp_utc,
          code: 'TIMELINE_OVERLAP',
          severity: 'error',
          message: `Timestamp overlap/duplicate detected at ${report.timestamp_utc} (${report.event_type}).`,
        });
      }
      seenTimestamps.add(currMs);

      if (prevMs !== null && currMs > prevMs) {
        const deltaHours = (currMs - prevMs) / (1000 * 3600);
        // Flag at-sea reporting gap > 30 hours (excluding normal multi-day port stays)
        if (!inPort && report.event_type !== 'DEPARTURE' && deltaHours > MAX_AT_SEA_REPORT_GAP_HOURS) {
          issues.push({
            id: `val-${report.id}-gap`,
            reportId: report.id,
            voyageNumber: report.voyage_number,
            timestampUtc: report.timestamp_utc,
            code: 'TIMELINE_GAP',
            severity: 'warning',
            message: `At-sea reporting gap of ${roundNum(deltaHours, 1)}h exceeds ${MAX_AT_SEA_REPORT_GAP_HOURS}h between ${prevReport?.event_type} and ${report.event_type}.`,
          });
        }
      }
    }

    // 2. ROB Mass Balance Check: Prev ROB + BDN Bunkered - Total Consumed ≈ Current ROB (> 1.5% variance)
    const { expectedRob, bunkeredInWindow, consumedByGrade } = computeExpectedRob(
      prevRob,
      bdns,
      prevReport ? prevReport.timestamp_utc : null,
      report.timestamp_utc,
      report.fuel_consumed_by_consumer
    );

    for (const grade of FUEL_GRADES) {
      const reportedRob = report.rob_snapshot?.[grade];
      if (reportedRob === undefined || reportedRob === null) continue;

      const prevGradeRob = Number(prevRob[grade] || 0);
      const expected = expectedRob[grade];
      const variance = Math.abs(reportedRob - expected);
      const denominator = Math.max(prevGradeRob + bunkeredInWindow[grade], expected, reportedRob);

      if (denominator > 0.1 && variance / denominator > ROB_VARIANCE_TOLERANCE_RATIO) {
        const variancePct = roundNum((variance / denominator) * 100, 2);
        issues.push({
          id: `val-${report.id}-rob-${grade}`,
          reportId: report.id,
          voyageNumber: report.voyage_number,
          timestampUtc: report.timestamp_utc,
          code: 'ROB_MASS_BALANCE',
          severity: 'warning',
          message: `${grade} ROB mass balance variance ${variancePct}% (>1.5%): expected ${expected} MT (prev ${roundNum(prevGradeRob, 2)} + bunkered ${roundNum(bunkeredInWindow[grade], 2)} - consumed ${roundNum(consumedByGrade[grade], 2)}), reported ${roundNum(reportedRob, 2)} MT.`,
        });
      }
    }

    // 3. Speed Plausibility Check (> 26 knots)
    const distance = Number(report.distance_over_ground_nm || 0);
    const hours = Number(report.steaming_hours || 0);
    if (hours > 0 && distance > 0) {
      const avgSpeed = distance / hours;
      if (avgSpeed > MAX_PLAUSIBLE_SPEED_KNOTS) {
        issues.push({
          id: `val-${report.id}-speed`,
          reportId: report.id,
          voyageNumber: report.voyage_number,
          timestampUtc: report.timestamp_utc,
          code: 'SPEED_PLAUSIBILITY',
          severity: 'error',
          message: `Implausible average speed of ${roundNum(avgSpeed, 1)} kn (${distance} NM / ${hours}h exceeds ${MAX_PLAUSIBLE_SPEED_KNOTS} kn limit).`,
        });
      }
    }

    // 4. Main Engine consumption > 0 while distance == 0 without anchoring/maneuvering flag
    const consumerTotals = sumFuelByConsumer(report.fuel_consumed_by_consumer);
    const isManeuveringOrAnchorEvent =
      report.event_type === 'ANCHOR_DROP' ||
      report.event_type === 'ANCHOR_UP' ||
      report.event_type === 'DRIFTING' ||
      report.event_type === 'DEPARTURE' ||
      report.event_type === 'ARRIVAL';

    if (consumerTotals.me > 0 && distance <= 0 && !isManeuveringOrAnchorEvent) {
      issues.push({
        id: `val-${report.id}-me-zero-dist`,
        reportId: report.id,
        voyageNumber: report.voyage_number,
        timestampUtc: report.timestamp_utc,
        code: 'ME_CONSUMPTION_ZERO_DISTANCE',
        severity: 'warning',
        message: `Main Engine consumed ${roundNum(consumerTotals.me, 2)} MT with 0 NM distance on ${report.event_type} report without an anchoring/drifting flag.`,
      });
    }

    // 5. Cargo Carried > Deadweight Tonnage Check
    const cargo = Number(report.cargo_carried_mt || 0);
    if (profile.deadweight_tonnage > 0 && cargo > profile.deadweight_tonnage) {
      issues.push({
        id: `val-${report.id}-cargo-dwt`,
        reportId: report.id,
        voyageNumber: report.voyage_number,
        timestampUtc: report.timestamp_utc,
        code: 'CARGO_EXCEEDS_DWT',
        severity: 'error',
        message: `Cargo carried (${cargo.toLocaleString()} MT) exceeds vessel Deadweight Tonnage (${profile.deadweight_tonnage.toLocaleString()} MT).`,
      });
    }

    // Advance state
    prevRob = { ...prevRob, ...report.rob_snapshot };
    prevReport = report;
    if (report.event_type === 'DEPARTURE') {
      inPort = false;
    } else if (report.event_type === 'ARRIVAL') {
      inPort = true;
    }
  }

  return issues;
}

/**
 * Main deterministic EU MRV, EU ETS & IMO DCS (SEEMP Part II) calculation engine.
 * Segments operational reports into Voyage Legs and Port Stays, computes emissions,
 * transport work, efficiency ratios, validation flags, and annual summaries.
 */
export function calculateVesselEmissions(
  reports: OperationalReport[],
  bdns: BunkerDeliveryNote[],
  profile: VesselEmissionProfile
): EmissionsCalculationResult {
  const sortedReports = [...reports].sort(
    (a, b) => Date.parse(a.timestamp_utc) - Date.parse(b.timestamp_utc)
  );

  const validationIssues = validateLogs(sortedReports, bdns, profile);
  const issuesByReportId = new Map<string, ValidationIssue[]>();
  for (const issue of validationIssues) {
    const list = issuesByReportId.get(issue.reportId) || [];
    list.push(issue);
    issuesByReportId.set(issue.reportId, list);
  }

  const segments: LedgerSegment[] = [];

  interface ActiveLegAccumulator {
    voyageNumber: string;
    fromPort: string;
    startUtc: string;
    cargoCarriedMt: number;
    distanceNm: number;
    hours: number;
    fuelByGrade: Record<FuelGrade, number>;
    fuelByConsumer: Record<ConsumerKey, number>;
    emissions: EmissionsBreakdown;
    reportIds: string[];
  }

  interface ActivePortStayAccumulator {
    voyageNumber: string;
    port: string;
    startUtc: string;
    hours: number;
    fuelByGrade: Record<FuelGrade, number>;
    fuelByConsumer: Record<ConsumerKey, number>;
    emissions: EmissionsBreakdown;
    reportIds: string[];
  }

  let activeLeg: ActiveLegAccumulator | null = null;
  let activePortStay: ActivePortStayAccumulator | null = null;
  let segmentSeq = 1;

  const accumulateReportInto = (
    target: {
      fuelByGrade: Record<FuelGrade, number>;
      fuelByConsumer: Record<ConsumerKey, number>;
      emissions: EmissionsBreakdown;
      reportIds: string[];
    },
    report: OperationalReport
  ) => {
    const byGrade = sumFuelConsumedByGrade(report.fuel_consumed_by_consumer);
    const byConsumer = sumFuelByConsumer(report.fuel_consumed_by_consumer);
    const reportEmissions = calculateEmissionsForFuelMap(
      byGrade,
      profile,
      bdns,
      report.timestamp_utc
    );

    for (const g of FUEL_GRADES) {
      target.fuelByGrade[g] = roundNum(target.fuelByGrade[g] + byGrade[g], 4);
    }
    for (const c of CONSUMER_KEYS) {
      target.fuelByConsumer[c] = roundNum(target.fuelByConsumer[c] + byConsumer[c], 4);
    }
    target.emissions = addEmissions(target.emissions, reportEmissions);
    target.reportIds.push(report.id);
  };

  const finalizeLeg = (
    leg: ActiveLegAccumulator,
    toPort: string,
    endUtc: string,
    isOngoing: boolean
  ) => {
    const year = new Date(endUtc || leg.startUtc).getUTCFullYear() || new Date().getUTCFullYear();
    const { scope, isEuMrvApplicable, etsFactor } = classifyVoyageScope(leg.fromPort, toPort);
    const fuelTotalMt = roundNum(
      FUEL_GRADES.reduce((acc, g) => acc + leg.fuelByGrade[g], 0),
      3
    );
    const transportWorkTnm = roundNum(leg.cargoCarriedMt * leg.distanceNm, 2);
    const gFuelPerTnm =
      transportWorkTnm > 0 ? roundNum((fuelTotalMt * 1_000_000) / transportWorkTnm, 2) : null;
    const gCo2PerTnm =
      transportWorkTnm > 0
        ? roundNum((leg.emissions.co2_mt * 1_000_000) / transportWorkTnm, 2)
        : null;

    const segIssues = leg.reportIds.flatMap((rid) => issuesByReportId.get(rid) || []);

    segments.push({
      id: `seg-leg-${segmentSeq++}`,
      segmentType: 'VOYAGE_LEG',
      voyageNumber: leg.voyageNumber,
      year,
      fromPort: leg.fromPort,
      toPort: toPort || 'AT SEA',
      fromPortName: getPortDisplayName(leg.fromPort),
      toPortName: toPort ? getPortDisplayName(toPort) : 'In Progress (At Sea)',
      startUtc: leg.startUtc,
      endUtc,
      isOngoing,
      scope,
      isEuMrvApplicable,
      etsFactor,
      distanceNm: roundNum(leg.distanceNm, 2),
      hours: roundNum(leg.hours, 2),
      cargoCarriedMt: roundNum(leg.cargoCarriedMt, 2),
      transportWorkTnm,
      fuelTotalMt,
      fuelAtSeaMt: fuelTotalMt,
      fuelAtBerthMt: 0,
      fuelByGrade: leg.fuelByGrade,
      fuelByConsumer: leg.fuelByConsumer,
      emissions: leg.emissions,
      etsExposureCo2eMt: roundNum(leg.emissions.co2e_mt * etsFactor, 4),
      gFuelPerTnm,
      gCo2PerTnm,
      reportIds: leg.reportIds,
      validationIssues: segIssues,
      validationStatus: segIssues.length > 0 ? 'NEEDS_REVIEW' : 'VERIFIED_OK',
    });
  };

  const finalizePortStay = (stay: ActivePortStayAccumulator, endUtc: string, isOngoing: boolean) => {
    const year = new Date(endUtc || stay.startUtc).getUTCFullYear() || new Date().getUTCFullYear();
    const { scope, isEuMrvApplicable, etsFactor } = classifyPortStayScope(stay.port);
    const fuelTotalMt = roundNum(
      FUEL_GRADES.reduce((acc, g) => acc + stay.fuelByGrade[g], 0),
      3
    );
    const startMs = Date.parse(stay.startUtc);
    const endMs = Date.parse(endUtc);
    const computedHours =
      stay.hours > 0
        ? stay.hours
        : Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs
        ? (endMs - startMs) / (1000 * 3600)
        : 0;

    const segIssues = stay.reportIds.flatMap((rid) => issuesByReportId.get(rid) || []);
    const portRecord = getPortByLocode(stay.port);
    const portLabel = portRecord ? `${portRecord.name} (${portRecord.un_locode})` : stay.port;

    segments.push({
      id: `seg-port-${segmentSeq++}`,
      segmentType: 'PORT_STAY',
      voyageNumber: stay.voyageNumber,
      year,
      fromPort: stay.port,
      toPort: stay.port,
      fromPortName: portLabel,
      toPortName: portLabel,
      startUtc: stay.startUtc,
      endUtc,
      isOngoing,
      scope,
      isEuMrvApplicable,
      etsFactor,
      distanceNm: 0,
      hours: roundNum(computedHours, 2),
      cargoCarriedMt: 0,
      transportWorkTnm: 0,
      fuelTotalMt,
      fuelAtSeaMt: 0,
      fuelAtBerthMt: fuelTotalMt,
      fuelByGrade: stay.fuelByGrade,
      fuelByConsumer: stay.fuelByConsumer,
      emissions: stay.emissions,
      etsExposureCo2eMt: roundNum(stay.emissions.co2e_mt * etsFactor, 4),
      gFuelPerTnm: null,
      gCo2PerTnm: null,
      reportIds: stay.reportIds,
      validationIssues: segIssues,
      validationStatus: segIssues.length > 0 ? 'NEEDS_REVIEW' : 'VERIFIED_OK',
    });
  };

  for (const report of sortedReports) {
    if (report.event_type === 'DEPARTURE') {
      // If we were in a port stay since last ARRIVAL, this DEPARTURE closes the Port Stay (its fuel is At Berth)
      if (activePortStay) {
        const startMs = Date.parse(activePortStay.startUtc);
        const endMs = Date.parse(report.timestamp_utc);
        if (report.steaming_hours > 0) {
          activePortStay.hours += report.steaming_hours;
        } else if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
          activePortStay.hours = (endMs - startMs) / (1000 * 3600);
        }
        accumulateReportInto(activePortStay, report);
        finalizePortStay(activePortStay, report.timestamp_utc, false);
        activePortStay = null;
      } else if (activeLeg) {
        // Close any dangling leg before opening a new one
        finalizeLeg(
          activeLeg,
          report.port_un_locode || activeLeg.fromPort,
          report.timestamp_utc,
          false
        );
      }

      // Open new Voyage Leg starting from this departure port
      activeLeg = {
        voyageNumber: report.voyage_number,
        fromPort: (report.port_un_locode || 'UNKNOWN').toUpperCase(),
        startUtc: report.timestamp_utc,
        cargoCarriedMt: Number(report.cargo_carried_mt || 0),
        distanceNm: 0,
        hours: 0,
        fuelByGrade: createEmptyFuelByGrade(),
        fuelByConsumer: createEmptyFuelByConsumer(),
        emissions: createEmptyEmissions(),
        reportIds: [report.id],
      };

      // If this DEPARTURE had no preceding ARRIVAL (very first log) and still recorded pre-departure berth fuel,
      // record it cleanly as an initial Port Stay if > 0 fuel was consumed.
      const initFuel = sumFuelConsumedByGrade(report.fuel_consumed_by_consumer);
      const initFuelSum = FUEL_GRADES.reduce((acc, g) => acc + initFuel[g], 0);
      if (segments.length === 0 && initFuelSum > 0) {
        const initialStay: ActivePortStayAccumulator = {
          voyageNumber: report.voyage_number,
          port: (report.port_un_locode || 'UNKNOWN').toUpperCase(),
          startUtc: report.timestamp_utc,
          hours: Number(report.steaming_hours || 0),
          fuelByGrade: createEmptyFuelByGrade(),
          fuelByConsumer: createEmptyFuelByConsumer(),
          emissions: createEmptyEmissions(),
          reportIds: [],
        };
        accumulateReportInto(initialStay, report);
        finalizePortStay(initialStay, report.timestamp_utc, false);
      }
    } else if (report.event_type === 'ARRIVAL') {
      const arrivalPort = (report.port_un_locode || 'UNKNOWN').toUpperCase();
      if (activeLeg) {
        activeLeg.distanceNm += Number(report.distance_over_ground_nm || 0);
        activeLeg.hours += Number(report.steaming_hours || 0);
        if (report.cargo_carried_mt > 0 && activeLeg.cargoCarriedMt === 0) {
          activeLeg.cargoCarriedMt = Number(report.cargo_carried_mt);
        }
        accumulateReportInto(activeLeg, report);
        finalizeLeg(activeLeg, arrivalPort, report.timestamp_utc, false);
        activeLeg = null;
      } else {
        // Standalone arrival without prior departure
        const standaloneLeg: ActiveLegAccumulator = {
          voyageNumber: report.voyage_number,
          fromPort: arrivalPort,
          startUtc: report.timestamp_utc,
          cargoCarriedMt: Number(report.cargo_carried_mt || 0),
          distanceNm: Number(report.distance_over_ground_nm || 0),
          hours: Number(report.steaming_hours || 0),
          fuelByGrade: createEmptyFuelByGrade(),
          fuelByConsumer: createEmptyFuelByConsumer(),
          emissions: createEmptyEmissions(),
          reportIds: [],
        };
        accumulateReportInto(standaloneLeg, report);
        finalizeLeg(standaloneLeg, arrivalPort, report.timestamp_utc, false);
      }

      // Open Port Stay at the arrival port
      activePortStay = {
        voyageNumber: report.voyage_number,
        port: arrivalPort,
        startUtc: report.timestamp_utc,
        hours: 0,
        fuelByGrade: createEmptyFuelByGrade(),
        fuelByConsumer: createEmptyFuelByConsumer(),
        emissions: createEmptyEmissions(),
        reportIds: [],
      };
    } else {
      // NOON, ANCHOR_DROP, ANCHOR_UP, DRIFTING
      if (activeLeg) {
        activeLeg.distanceNm += Number(report.distance_over_ground_nm || 0);
        activeLeg.hours += Number(report.steaming_hours || 0);
        if (report.cargo_carried_mt > 0 && activeLeg.cargoCarriedMt === 0) {
          activeLeg.cargoCarriedMt = Number(report.cargo_carried_mt);
        }
        accumulateReportInto(activeLeg, report);
      } else if (activePortStay) {
        activePortStay.hours += Number(report.steaming_hours || 0);
        accumulateReportInto(activePortStay, report);
      }
    }
  }

  // Emit any in-progress leg if vessel is currently underway
  if (activeLeg && (activeLeg.distanceNm > 0 || activeLeg.hours > 0 || activeLeg.reportIds.length > 1)) {
    const lastReport = sortedReports[sortedReports.length - 1];
    finalizeLeg(activeLeg, '', lastReport?.timestamp_utc || activeLeg.startUtc, true);
  }

  // Emit an ongoing port stay if fuel/reports accrued after ARRIVAL without a DEPARTURE yet
  if (activePortStay && activePortStay.reportIds.length > 0) {
    const lastReport = sortedReports[sortedReports.length - 1];
    finalizePortStay(activePortStay, lastReport?.timestamp_utc || activePortStay.startUtc, true);
  }

  // =========================================================================
  // ANNUAL AGGREGATIONS: IMO DCS (GLOBAL) & EU MRV (EEA SCOPE)
  // =========================================================================
  const imoDcsByYear: Record<number, ImoDcsAnnualSummary> = {};
  const euMrvByYear: Record<number, EuMrvAnnualSummary> = {};
  const yearSet = new Set<number>();

  const ensureYear = (year: number) => {
    yearSet.add(year);
    if (!imoDcsByYear[year]) {
      imoDcsByYear[year] = {
        year,
        totalFuelMt: 0,
        fuelByGrade: createEmptyFuelByGrade(),
        totalDistanceNm: 0,
        totalHoursUnderway: 0,
        totalTransportWorkTnm: 0,
        totalEmissions: createEmptyEmissions(),
        avgGFuelPerTnm: null,
        avgGCo2PerTnm: null,
      };
    }
    if (!euMrvByYear[year]) {
      euMrvByYear[year] = {
        year,
        totalVoyagesCount: 0,
        totalPortStaysCount: 0,
        totalFuelMt: 0,
        fuelAtSeaMt: 0,
        fuelAtBerthMt: 0,
        fuelByGrade: createEmptyFuelByGrade(),
        fuelByConsumer: createEmptyFuelByConsumer(),
        totalDistanceNm: 0,
        totalHoursAtSea: 0,
        totalHoursAtBerth: 0,
        totalTransportWorkTnm: 0,
        emissions: createEmptyEmissions(),
        emissionsAtSea: createEmptyEmissions(),
        emissionsAtBerth: createEmptyEmissions(),
        euEtsSurrenderCo2eMt: 0,
        avgGFuelPerTnm: null,
        avgGCo2PerTnm: null,
      };
    }
  };

  for (const seg of segments) {
    ensureYear(seg.year);

    // 1. IMO DCS / SEEMP Part II (ALL voyages & port stays globally)
    const dcs = imoDcsByYear[seg.year];
    dcs.totalFuelMt = roundNum(dcs.totalFuelMt + seg.fuelTotalMt, 3);
    for (const g of FUEL_GRADES) {
      dcs.fuelByGrade[g] = roundNum(dcs.fuelByGrade[g] + seg.fuelByGrade[g], 3);
    }
    if (seg.segmentType === 'VOYAGE_LEG') {
      dcs.totalDistanceNm = roundNum(dcs.totalDistanceNm + seg.distanceNm, 2);
      dcs.totalHoursUnderway = roundNum(dcs.totalHoursUnderway + seg.hours, 2);
      dcs.totalTransportWorkTnm = roundNum(dcs.totalTransportWorkTnm + seg.transportWorkTnm, 2);
    }
    dcs.totalEmissions = addEmissions(dcs.totalEmissions, seg.emissions);

    // 2. EU MRV & EU ETS (Only EEA-applicable legs and EEA port stays)
    if (seg.isEuMrvApplicable) {
      const mrv = euMrvByYear[seg.year];
      if (seg.segmentType === 'VOYAGE_LEG') {
        mrv.totalVoyagesCount += 1;
        mrv.totalDistanceNm = roundNum(mrv.totalDistanceNm + seg.distanceNm, 2);
        mrv.totalHoursAtSea = roundNum(mrv.totalHoursAtSea + seg.hours, 2);
        mrv.totalTransportWorkTnm = roundNum(mrv.totalTransportWorkTnm + seg.transportWorkTnm, 2);
        mrv.fuelAtSeaMt = roundNum(mrv.fuelAtSeaMt + seg.fuelAtSeaMt, 3);
        mrv.emissionsAtSea = addEmissions(mrv.emissionsAtSea, seg.emissions);
      } else {
        mrv.totalPortStaysCount += 1;
        mrv.totalHoursAtBerth = roundNum(mrv.totalHoursAtBerth + seg.hours, 2);
        mrv.fuelAtBerthMt = roundNum(mrv.fuelAtBerthMt + seg.fuelAtBerthMt, 3);
        mrv.emissionsAtBerth = addEmissions(mrv.emissionsAtBerth, seg.emissions);
      }

      mrv.totalFuelMt = roundNum(mrv.totalFuelMt + seg.fuelTotalMt, 3);
      for (const g of FUEL_GRADES) {
        mrv.fuelByGrade[g] = roundNum(mrv.fuelByGrade[g] + seg.fuelByGrade[g], 3);
      }
      for (const c of CONSUMER_KEYS) {
        mrv.fuelByConsumer[c] = roundNum(mrv.fuelByConsumer[c] + seg.fuelByConsumer[c], 3);
      }
      mrv.emissions = addEmissions(mrv.emissions, seg.emissions);
      mrv.euEtsSurrenderCo2eMt = roundNum(mrv.euEtsSurrenderCo2eMt + seg.etsExposureCo2eMt, 4);
    }
  }

  // Finalize efficiency intensity averages per year
  for (const year of yearSet) {
    const dcs = imoDcsByYear[year];
    if (dcs.totalTransportWorkTnm > 0) {
      dcs.avgGFuelPerTnm = roundNum((dcs.totalFuelMt * 1_000_000) / dcs.totalTransportWorkTnm, 2);
      dcs.avgGCo2PerTnm = roundNum(
        (dcs.totalEmissions.co2_mt * 1_000_000) / dcs.totalTransportWorkTnm,
        2
      );
    }

    const mrv = euMrvByYear[year];
    if (mrv.totalTransportWorkTnm > 0) {
      mrv.avgGFuelPerTnm = roundNum((mrv.totalFuelMt * 1_000_000) / mrv.totalTransportWorkTnm, 2);
      mrv.avgGCo2PerTnm = roundNum(
        (mrv.emissions.co2_mt * 1_000_000) / mrv.totalTransportWorkTnm,
        2
      );
    }
  }

  const availableYears = Array.from(yearSet).sort((a, b) => b - a);
  if (availableYears.length === 0) {
    const currentYear = new Date().getUTCFullYear();
    ensureYear(currentYear);
    availableYears.push(currentYear);
  }

  // Compute latest ROB snapshot
  let latestRob: FuelByGrade = { ...(profile.initial_rob || {}) };
  if (sortedReports.length > 0) {
    const lastRep = sortedReports[sortedReports.length - 1];
    latestRob = { ...latestRob, ...lastRep.rob_snapshot };
  }

  return {
    segments: segments.reverse(), // Most recent first for ledger display
    validationIssues,
    imoDcsByYear,
    euMrvByYear,
    availableYears,
    latestRob,
  };
}
