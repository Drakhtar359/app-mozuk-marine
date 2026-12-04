export interface VesselHistoryEntry {
  shipName: string;
  role: string;
  startDate: string;
  endDate?: string;
}

export interface CrewMember {
  id: string;
  name: string;
  role: string;
  department?: 'master' | 'deck' | 'engine' | 'kitchen';
  nationality: string;
  signOnDate: string;
  signOnLocation?: string;
  dateOfBirth?: string;
  passportNumber?: string;
  passportExpiry?: string;
  seamanBookNo?: string;
  seamanBookExpiry?: string;
  vesselHistory?: VesselHistoryEntry[];
  assignedShipId?: string;
  assignedShipName?: string;
  email?: string;
  phoneNumber?: string;
  avatarUrl?: string;
  documents?: CrewDocument[];
}

export interface CrewDocument {
  id: string;
  title: string;
  type: 'certification' | 'documentation';
  documentNumber: string;
  issueDate: string;
  expiryDate?: string;
  authority: string;
  status: 'valid' | 'expiring' | 'expired';
  fileSize?: string;
}

export interface TechnicalDoc {
  id: string;
  title: string;
  documentType: string;
  documentNumber: string;
  issueDate: string;
  expiryDate: string;
  authority: string;
  status: 'valid' | 'expiring' | 'expired';
  category?: 'certifications' | 'technical_documentation' | 'misc';
}

export interface MaintenanceLog {
  id: string;
  title: string;
  category: 'Machinery' | 'Hull' | 'Electrical' | 'Safety' | 'Navigation';
  priority: 'urgent' | 'high' | 'medium' | 'low';
  loggedDate: string;
  dueDate: string;
  reportedBy: string;
  description: string;
  status: 'open' | 'in_progress' | 'completed';
}

export interface VisitorLog {
  id: string;
  date: string;
  fullName: string;
  company: string;
  reason: string;
  timeIn: string;
  timeOut?: string;
  location: string;
}

export type IMOBallastCode = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';

export interface ElectronicSignature {
  signedBy: string;
  rank: string;
  signedAt: string;
  signatureToken: string;
  role: 'ballast_officer' | 'master';
}

export interface BallastWaterLog {
  id: string;
  entryNumber?: number;
  date: string;
  time: string;
  imoCode?: IMOBallastCode;
  imoItem?: string; // e.g. "A-1, A-2, A-3", "C-1, C-2"
  operation: 'Ballasting' | 'Deballasting' | 'Internal Transfer' | 'Ballast Exchange (BWM)' | string;
  operationDescription?: string;
  tanks: string;
  volumeM3: number;
  gpsCoordinates: string;
  distanceFromLandNm?: number;
  depthMeters?: number;
  salinityPpt?: number;
  treatmentMethod?: string;
  officerInCharge: string;
  officerSignature?: ElectronicSignature;
  masterCountersignature?: ElectronicSignature;
  status?: 'draft' | 'signed_by_officer' | 'countersigned_by_master';
  isCorrection?: boolean;
  correctsEntryId?: string;
  correctionReason?: string;
  superseded?: boolean;
  remarks?: string;
}

export interface SewageWaterLog {
  id: string;
  date: string;
  time: string;
  type: 'Sewage (Black Water)' | 'Grey Water';
  operation: 'Discharge to Sea (Outside Special Area)' | 'Discharge to Shore Facility' | 'Internal Transfer to Holding Tank' | 'Treatment Plant Disinfection';
  tankSource: string;
  volumeM3: number;
  gpsCoordinates: string;
  shipSpeedKnots?: number;
  officerInCharge: string;
  remarks?: string;
}

export type MachinerySystemCategory =
  | 'Main Propulsion'
  | 'Auxiliary Power'
  | 'Boilers & Steam'
  | 'Deck & Cargo Machinery'
  | 'Pumps & Purifiers'
  | 'Steering & Navigation'
  | 'Safety & Environmental';

export interface OnboardMachine {
  id: string;
  code: string;
  name: string;
  category: MachinerySystemCategory;
  manufacturer: string;
  model: string;
  serialNumber?: string;
  location: string;
  runningHours?: number;
}

export interface SparePartItem {
  id: string;
  machineId: string;
  partName: string;
  partNumber: string;
  maker: string;
  quantityOnBoard: number;
  minRequiredQty: number;
  unit: string;
  storageLocation: string;
  critical: boolean;
  lastUpdated?: string;
  remarks?: string;
}

export interface ProcurementOrder {
  id: string;
  partName: string;
  partNumber: string;
  provider: string;
  orderDate: string;
  deliveryPort: string;
  quantity: number;
  status: 'ordered' | 'in_transit' | 'delivered';
  officerInCharge?: string;
  machineId?: string;
  machineName?: string;
  remarks?: string;
}

// ============================================================================
// EU MRV (Reg. 2015/757 & 2023/957), EU ETS & IMO DCS (SEEMP Part II) MODELS
// ============================================================================

export type FuelGrade = 'HFO' | 'LFO' | 'MDO_MGO' | 'LNG' | 'BIOFUEL' | 'METHANOL';

export type MonitoringMethod =
  | 'BDN_STOCKTAKE'
  | 'BUNKER_TANK_MONITORING'
  | 'FLOW_METERS'
  | 'DIRECT_CO2';

export type OperationalEventType =
  | 'DEPARTURE'
  | 'NOON'
  | 'ARRIVAL'
  | 'ANCHOR_DROP'
  | 'ANCHOR_UP'
  | 'DRIFTING';

export type EuMrvScope = 'INTRA_EEA' | 'INCOMING_EEA' | 'OUTGOING_EEA' | 'NON_EEA';

export type ConsumerKey = 'me' | 'ae' | 'boiler' | 'igg';

export type FuelByGrade = Partial<Record<FuelGrade, number>>;

export interface FuelConsumedByConsumer {
  me: FuelByGrade;
  ae: FuelByGrade;
  boiler: FuelByGrade;
  igg: FuelByGrade;
}

export interface PortRecord {
  un_locode: string;
  name: string;
  country_code: string;
  is_eea: boolean;
  is_outermost_region?: boolean;
}

export interface VesselEmissionProfile {
  vessel_id: string;
  imo_number: string;
  ship_type: string;
  gross_tonnage: number;
  net_tonnage: number;
  deadweight_tonnage: number;
  eedi_eexi_value?: number;
  monitoring_method: MonitoringMethod;
  lng_methane_slip_percent?: number; // Configurable engine methane slip % (C_slip), e.g., 3.1 for Otto dual-fuel
  initial_rob: FuelByGrade;
}

export interface BunkerDeliveryNote {
  id: string;
  vessel_id: string;
  bdn_number: string;
  bunkering_date_utc: string; // ISO-8601 strict UTC
  port_un_locode: string;
  fuel_grade: FuelGrade;
  mass_mt: number;
  density_kg_m3: number;
  sulfur_percent: number;
  lcv_mj_kg: number;
  custom_ef_co2?: number | null;
  custom_ef_ch4?: number | null;
  custom_ef_n2o?: number | null;
  supplier?: string;
  remarks?: string;
}

export interface OperationalReport {
  id: string;
  vessel_id: string;
  voyage_number: string;
  event_type: OperationalEventType;
  timestamp_utc: string; // ISO-8601 strict UTC
  port_un_locode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  distance_over_ground_nm: number;
  steaming_hours: number;
  cargo_carried_mt: number;
  fuel_consumed_by_consumer: FuelConsumedByConsumer;
  rob_snapshot: FuelByGrade;
  remarks?: string;
}

export interface ValidationIssue {
  id: string;
  reportId: string;
  voyageNumber: string;
  timestampUtc: string;
  code:
    | 'ROB_MASS_BALANCE'
    | 'TIMELINE_OVERLAP'
    | 'TIMELINE_GAP'
    | 'SPEED_PLAUSIBILITY'
    | 'ME_CONSUMPTION_ZERO_DISTANCE'
    | 'CARGO_EXCEEDS_DWT';
  severity: 'warning' | 'error';
  message: string;
}

export interface EmissionsBreakdown {
  co2_mt: number;
  ch4_mt: number;
  n2o_mt: number;
  co2e_mt: number;
}

export interface LedgerSegment {
  id: string;
  segmentType: 'VOYAGE_LEG' | 'PORT_STAY';
  voyageNumber: string;
  year: number;
  fromPort: string;
  toPort: string;
  fromPortName: string;
  toPortName: string;
  startUtc: string;
  endUtc: string;
  isOngoing: boolean;
  scope: EuMrvScope;
  isEuMrvApplicable: boolean;
  etsFactor: number; // 1.0 (Intra-EEA / EEA Port), 0.5 (In/Out EEA), 0.0 (Non-EEA)
  distanceNm: number;
  hours: number;
  cargoCarriedMt: number;
  transportWorkTnm: number; // Cargo MT * Distance NM
  fuelTotalMt: number;
  fuelAtSeaMt: number;
  fuelAtBerthMt: number;
  fuelByGrade: Record<FuelGrade, number>;
  fuelByConsumer: Record<ConsumerKey, number>;
  emissions: EmissionsBreakdown;
  etsExposureCo2eMt: number;
  gFuelPerTnm: number | null;
  gCo2PerTnm: number | null;
  reportIds: string[];
  validationIssues: ValidationIssue[];
  validationStatus: 'VERIFIED_OK' | 'NEEDS_REVIEW';
}

export interface ImoDcsAnnualSummary {
  year: number;
  totalFuelMt: number;
  fuelByGrade: Record<FuelGrade, number>;
  totalDistanceNm: number;
  totalHoursUnderway: number;
  totalTransportWorkTnm: number;
  totalEmissions: EmissionsBreakdown;
  avgGFuelPerTnm: number | null;
  avgGCo2PerTnm: number | null;
}

export interface EuMrvAnnualSummary {
  year: number;
  totalVoyagesCount: number;
  totalPortStaysCount: number;
  totalFuelMt: number;
  fuelAtSeaMt: number;
  fuelAtBerthMt: number;
  fuelByGrade: Record<FuelGrade, number>;
  fuelByConsumer: Record<ConsumerKey, number>;
  totalDistanceNm: number;
  totalHoursAtSea: number;
  totalHoursAtBerth: number;
  totalTransportWorkTnm: number;
  emissions: EmissionsBreakdown;
  emissionsAtSea: EmissionsBreakdown;
  emissionsAtBerth: EmissionsBreakdown;
  euEtsSurrenderCo2eMt: number;
  avgGFuelPerTnm: number | null;
  avgGCo2PerTnm: number | null;
}

export interface EmissionsCalculationResult {
  segments: LedgerSegment[];
  validationIssues: ValidationIssue[];
  imoDcsByYear: Record<number, ImoDcsAnnualSummary>;
  euMrvByYear: Record<number, EuMrvAnnualSummary>;
  availableYears: number[];
  latestRob: FuelByGrade;
}

export interface Ship {
  id: string;
  name: string;
  imo: string;
  type?: string;
  builtYear?: number;
  grossTonnage?: number;
  flag?: string;
  classification?: string;
  crew: CrewMember[];
  documents: TechnicalDoc[];
  maintenance: MaintenanceLog[];
  visitors?: VisitorLog[];
  ballastWaterLogs?: BallastWaterLog[];
  sewageWaterLogs?: SewageWaterLog[];
  procurementOrders?: ProcurementOrder[];
  machines?: OnboardMachine[];
  spareParts?: SparePartItem[];
  emissionProfile?: VesselEmissionProfile;
  bunkerDeliveryNotes?: BunkerDeliveryNote[];
  operationalReports?: OperationalReport[];
  addedAt: string;
}

export interface CompanyContactPerson {
  id: string;
  fullName: string;
  position: string;
  country: string;
  phoneNumber: string;
  email: string;
  description?: string;
}

export interface CompanyEmployee {
  id: string;
  name: string;
  dateOfBirth: string;
  dateOfJoining: string;
  email: string;
  phoneNumber: string;
  position: string;
  country: string;
  city: string;
}

export interface CompanyCustomer {
  id: string;
  name: string;
  contactPerson: string;
  email: string;
  phoneNumber: string;
  country: string;
  city: string;
  contractType?: string;
  notes?: string;
}

export type SubscriptionTier = 'Free' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond';

export interface ShipOwnerDetails {
  companyName: string;
  country: string;
  phoneNumber: string;
  subscriptionTier?: SubscriptionTier;
  logoUrl?: string;
  contactPeople: CompanyContactPerson[];
  employees?: CompanyEmployee[];
  customers?: CompanyCustomer[];
  employeeAccess?: Record<string, string[]>;
}

export const getEffectiveVesselHistory = (crew: CrewMember): VesselHistoryEntry[] => {
  const history = crew.vesselHistory ? [...crew.vesselHistory] : [];

  if (crew.assignedShipName) {
    const hasActiveEntryForShip = history.some(
      (h) => h.shipName.toLowerCase() === crew.assignedShipName!.toLowerCase() && !h.endDate
    );
    if (!hasActiveEntryForShip) {
      const closedEntryIdx = history.findIndex(
        (h) => h.shipName.toLowerCase() === crew.assignedShipName!.toLowerCase()
      );
      if (closedEntryIdx !== -1) {
        history[closedEntryIdx] = {
          ...history[closedEntryIdx],
          role: history[closedEntryIdx].role || crew.role,
          endDate: undefined,
        };
      } else {
        history.unshift({
          shipName: crew.assignedShipName,
          role: crew.role,
          startDate: crew.signOnDate || 'Active',
        });
      }
    }
  }

  return history;
};
