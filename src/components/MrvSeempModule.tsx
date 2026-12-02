import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BunkerDeliveryNote,
  ConsumerKey,
  FuelByGrade,
  FuelConsumedByConsumer,
  FuelGrade,
  LedgerSegment,
  MonitoringMethod,
  OperationalEventType,
  OperationalReport,
  Ship,
  VesselEmissionProfile,
} from '../types/vessel';
import {
  calculateVesselEmissions,
  computeExpectedRob,
  CONSUMER_KEYS,
  CONSUMER_LABELS,
  FUEL_GRADE_LABELS,
  FUEL_GRADES,
  getDefaultEmissionProfile,
  roundNum,
  validateLogs,
} from '../lib/emissions/calculator';
import { getPortByLocode, isEeaPort, PORT_REGISTRY } from '../lib/emissions/ports';
import {
  buildLedgerCsv,
  buildThetisMrvJson,
  buildThetisMrvXml,
  buildVerifierExcelWorkbookXml,
  triggerFileDownload,
} from '../lib/emissions/exporters';
import {
  AlertTriangle,
  Anchor,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Flame,
  Fuel,
  Gauge,
  Globe,
  Navigation,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Ship as ShipIcon,
  Trash2,
  X,
} from 'lucide-react';

interface MrvSeempModuleProps {
  ship: Ship;
  onUpdateShip: (updatedShip: Ship) => void;
}

const EVENT_TYPES: OperationalEventType[] = [
  'DEPARTURE',
  'NOON',
  'ARRIVAL',
  'ANCHOR_DROP',
  'ANCHOR_UP',
  'DRIFTING',
];

const MONITORING_METHODS: Array<{ value: MonitoringMethod; label: string }> = [
  { value: 'BDN_STOCKTAKE', label: 'Method A: BDN & Periodic Stocktakes' },
  { value: 'BUNKER_TANK_MONITORING', label: 'Method B: Bunker Fuel Tank Monitoring' },
  { value: 'FLOW_METERS', label: 'Method C: Flow Meters for Applicable Combustion' },
  { value: 'DIRECT_CO2', label: 'Method D: Direct CO2 Emissions Measurement' },
];

const PRIMARY_GRADES: FuelGrade[] = ['HFO', 'MDO_MGO', 'LFO', 'LNG'];

function formatUtcShort(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = d.getUTCFullYear();
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const min = String(d.getUTCMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min} UTC`;
}

function toDatetimeLocalUtc(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  if (isNaN(d.getTime())) return new Date().toISOString().slice(0, 16);
  return d.toISOString().slice(0, 16);
}

function emptyConsumerMatrix(): FuelConsumedByConsumer {
  return { me: {}, ae: {}, boiler: {}, igg: {} };
}

export const MrvSeempModule: React.FC<MrvSeempModuleProps> = ({ ship, onUpdateShip }) => {
  const profile: VesselEmissionProfile = useMemo(() => getDefaultEmissionProfile(ship), [ship]);
  const reports: OperationalReport[] = ship.operationalReports || [];
  const bdns: BunkerDeliveryNote[] = ship.bunkerDeliveryNotes || [];

  const calc = useMemo(
    () => calculateVesselEmissions(reports, bdns, profile),
    [reports, bdns, profile]
  );

  // Sub-view & Filter State
  const [subView, setSubView] = useState<'ledger' | 'events_bdns' | 'breakdown'>('ledger');
  const [selectedYear, setSelectedYear] = useState<number>(
    calc.availableYears[0] || new Date().getUTCFullYear()
  );
  const [scopeFilter, setScopeFilter] = useState<'all' | 'mrv_only'>('all');
  const [validationFilter, setValidationFilter] = useState<'all' | 'VERIFIED_OK' | 'NEEDS_REVIEW'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedSegmentId, setExpandedSegmentId] = useState<string | null>(null);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const exportBtnRef = useRef<HTMLButtonElement | null>(null);
  const [exportMenuPos, setExportMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  useEffect(() => {
    if (!isExportMenuOpen) return;
    const updatePosition = () => {
      const btn = exportBtnRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const menuWidth = 288; // w-72
      const left = Math.max(12, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12));
      setExportMenuPos({ top: rect.bottom + 8, left });
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isExportMenuOpen]);

  // Modals
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [entryModalTab, setEntryModalTab] = useState<'event' | 'bdn'>('event');
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [showAllFuelGrades, setShowAllFuelGrades] = useState(false);

  // Quick Event Form State
  const latestReport = useMemo(() => {
    if (reports.length === 0) return null;
    return [...reports].sort((a, b) => Date.parse(b.timestamp_utc) - Date.parse(a.timestamp_utc))[0];
  }, [reports]);

  const [evVoyage, setEvVoyage] = useState('');
  const [evType, setEvType] = useState<OperationalEventType>('NOON');
  const [evTimestamp, setEvTimestamp] = useState('');
  const [evPortLocode, setEvPortLocode] = useState('');
  const [evLat, setEvLat] = useState('');
  const [evLng, setEvLng] = useState('');
  const [evDistanceNm, setEvDistanceNm] = useState('');
  const [evHours, setEvHours] = useState('24');
  const [evCargoMt, setEvCargoMt] = useState('');
  const [evFuelMatrix, setEvFuelMatrix] = useState<FuelConsumedByConsumer>(emptyConsumerMatrix());
  const [evRobSnapshot, setEvRobSnapshot] = useState<FuelByGrade>({});
  const [evRemarks, setEvRemarks] = useState('');

  // Quick BDN Form State
  const [bdnNumber, setBdnNumber] = useState('');
  const [bdnDateUtc, setBdnDateUtc] = useState('');
  const [bdnPort, setBdnPort] = useState('NLRTM');
  const [bdnGrade, setBdnGrade] = useState<FuelGrade>('HFO');
  const [bdnMassMt, setBdnMassMt] = useState('');
  const [bdnDensity, setBdnDensity] = useState('985');
  const [bdnSulfur, setBdnSulfur] = useState('0.45');
  const [bdnLcv, setBdnLcv] = useState('40.5');
  const [bdnSupplier, setBdnSupplier] = useState('');
  const [bdnCustomEfCo2, setBdnCustomEfCo2] = useState('');
  const [bdnCustomEfCh4, setBdnCustomEfCh4] = useState('');
  const [bdnCustomEfN2o, setBdnCustomEfN2o] = useState('');
  const [bdnRemarks, setBdnRemarks] = useState('');

  // Vessel Emission Profile Form State
  const [profShipType, setProfShipType] = useState(profile.ship_type);
  const [profGt, setProfGt] = useState(String(profile.gross_tonnage));
  const [profNt, setProfNt] = useState(String(profile.net_tonnage));
  const [profDwt, setProfDwt] = useState(String(profile.deadweight_tonnage));
  const [profEedi, setProfEedi] = useState(profile.eedi_eexi_value ? String(profile.eedi_eexi_value) : '');
  const [profMethod, setProfMethod] = useState<MonitoringMethod>(profile.monitoring_method);
  const [profLngSlip, setProfLngSlip] = useState(String(profile.lng_methane_slip_percent ?? 0));
  const [profInitialRob, setProfInitialRob] = useState<FuelByGrade>({ ...profile.initial_rob });

  const openEntryModal = (tab: 'event' | 'bdn' = 'event') => {
    setEntryModalTab(tab);
    const baseTime = latestReport
      ? new Date(Date.parse(latestReport.timestamp_utc) + 24 * 3600 * 1000)
      : new Date();
    setEvVoyage(latestReport?.voyage_number || `VOY-${new Date().getUTCFullYear().toString().slice(-2)}01`);
    setEvType(latestReport?.event_type === 'ARRIVAL' ? 'DEPARTURE' : 'NOON');
    setEvTimestamp(toDatetimeLocalUtc(baseTime.toISOString()));
    setEvPortLocode(latestReport?.event_type === 'ARRIVAL' ? latestReport.port_un_locode || 'NLRTM' : '');
    setEvLat('');
    setEvLng('');
    setEvDistanceNm(latestReport?.event_type === 'ARRIVAL' ? '0' : '280');
    setEvHours('24');
    setEvCargoMt(String(latestReport?.cargo_carried_mt ?? Math.round(profile.deadweight_tonnage * 0.72)));
    setEvFuelMatrix(emptyConsumerMatrix());
    setEvRobSnapshot({ ...calc.latestRob });
    setEvRemarks('');

    setBdnNumber(`BDN-${new Date().getUTCFullYear()}-${String(bdns.length + 1).padStart(3, '0')}`);
    setBdnDateUtc(toDatetimeLocalUtc(new Date().toISOString()));
    setBdnPort(latestReport?.port_un_locode || 'NLRTM');
    setBdnGrade('HFO');
    setBdnMassMt('');
    setBdnDensity('985');
    setBdnSulfur('0.45');
    setBdnLcv('40.5');
    setBdnSupplier('');
    setBdnCustomEfCo2('');
    setBdnCustomEfCh4('');
    setBdnCustomEfN2o('');
    setBdnRemarks('');

    setIsEntryModalOpen(true);
  };

  const openProfileModal = () => {
    setProfShipType(profile.ship_type);
    setProfGt(String(profile.gross_tonnage));
    setProfNt(String(profile.net_tonnage));
    setProfDwt(String(profile.deadweight_tonnage));
    setProfEedi(profile.eedi_eexi_value ? String(profile.eedi_eexi_value) : '');
    setProfMethod(profile.monitoring_method);
    setProfLngSlip(String(profile.lng_methane_slip_percent ?? 0));
    setProfInitialRob({ ...profile.initial_rob });
    setIsProfileModalOpen(true);
  };

  // Live auto-calculated ROB preview & live pre-verification warnings inside Quick Event Modal
  const candidateTimestampIso = evTimestamp ? `${evTimestamp}:00Z` : new Date().toISOString();

  const liveRobPreview = useMemo(() => {
    return computeExpectedRob(
      calc.latestRob,
      bdns,
      latestReport ? latestReport.timestamp_utc : null,
      candidateTimestampIso,
      evFuelMatrix
    );
  }, [calc.latestRob, bdns, latestReport, candidateTimestampIso, evFuelMatrix]);

  const liveValidationWarnings = useMemo(() => {
    if (!isEntryModalOpen || entryModalTab !== 'event') return [];
    const candidateReport: OperationalReport = {
      id: 'candidate-preview',
      vessel_id: ship.id,
      voyage_number: evVoyage.trim() || 'VOY-DRAFT',
      event_type: evType,
      timestamp_utc: candidateTimestampIso,
      port_un_locode: evPortLocode.trim() ? evPortLocode.trim().toUpperCase() : null,
      latitude: evLat ? parseFloat(evLat) : null,
      longitude: evLng ? parseFloat(evLng) : null,
      distance_over_ground_nm: parseFloat(evDistanceNm) || 0,
      steaming_hours: parseFloat(evHours) || 0,
      cargo_carried_mt: parseFloat(evCargoMt) || 0,
      fuel_consumed_by_consumer: evFuelMatrix,
      rob_snapshot: evRobSnapshot,
      remarks: evRemarks.trim() || undefined,
    };
    const allIssues = validateLogs([...reports, candidateReport], bdns, profile);
    return allIssues.filter((i) => i.reportId === 'candidate-preview');
  }, [
    isEntryModalOpen,
    entryModalTab,
    ship.id,
    evVoyage,
    evType,
    candidateTimestampIso,
    evPortLocode,
    evLat,
    evLng,
    evDistanceNm,
    evHours,
    evCargoMt,
    evFuelMatrix,
    evRobSnapshot,
    evRemarks,
    reports,
    bdns,
    profile,
  ]);

  const activeGrades = showAllFuelGrades ? FUEL_GRADES : PRIMARY_GRADES;

  const updateFuelCell = (consumer: ConsumerKey, grade: FuelGrade, rawVal: string) => {
    const num = rawVal === '' ? undefined : parseFloat(rawVal);
    setEvFuelMatrix((prev) => ({
      ...prev,
      [consumer]: {
        ...prev[consumer],
        [grade]: num !== undefined && Number.isFinite(num) ? num : undefined,
      },
    }));
  };

  const applyExpectedRobToForm = () => {
    const next: FuelByGrade = {};
    for (const g of FUEL_GRADES) {
      if (liveRobPreview.expectedRob[g] > 0 || calc.latestRob[g] !== undefined) {
        next[g] = liveRobPreview.expectedRob[g];
      }
    }
    setEvRobSnapshot(next);
  };

  // Handlers: Save Event, Save BDN, Save Profile, Delete
  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const newReport: OperationalReport = {
      id: `oprep-${Date.now()}`,
      vessel_id: ship.id,
      voyage_number: evVoyage.trim() || 'VOY-2601',
      event_type: evType,
      timestamp_utc: candidateTimestampIso,
      port_un_locode: evPortLocode.trim() ? evPortLocode.trim().toUpperCase() : null,
      latitude: evLat ? parseFloat(evLat) : null,
      longitude: evLng ? parseFloat(evLng) : null,
      distance_over_ground_nm: parseFloat(evDistanceNm) || 0,
      steaming_hours: parseFloat(evHours) || 0,
      cargo_carried_mt: parseFloat(evCargoMt) || 0,
      fuel_consumed_by_consumer: evFuelMatrix,
      rob_snapshot: evRobSnapshot,
      remarks: evRemarks.trim() || undefined,
    };

    onUpdateShip({
      ...ship,
      emissionProfile: profile,
      operationalReports: [...reports, newReport],
    });
    setIsEntryModalOpen(false);
  };

  const handleSaveBdn = (e: React.FormEvent) => {
    e.preventDefault();
    const mass = parseFloat(bdnMassMt);
    if (!bdnNumber.trim() || !Number.isFinite(mass) || mass <= 0) return;

    const newBdn: BunkerDeliveryNote = {
      id: `bdn-${Date.now()}`,
      vessel_id: ship.id,
      bdn_number: bdnNumber.trim(),
      bunkering_date_utc: bdnDateUtc ? `${bdnDateUtc}:00Z` : new Date().toISOString(),
      port_un_locode: (bdnPort.trim() || 'NLRTM').toUpperCase(),
      fuel_grade: bdnGrade,
      mass_mt: mass,
      density_kg_m3: parseFloat(bdnDensity) || 980,
      sulfur_percent: parseFloat(bdnSulfur) || 0.45,
      lcv_mj_kg: parseFloat(bdnLcv) || 40.5,
      supplier: bdnSupplier.trim() || undefined,
      custom_ef_co2: bdnCustomEfCo2.trim() !== '' ? parseFloat(bdnCustomEfCo2) : null,
      custom_ef_ch4: bdnCustomEfCh4.trim() !== '' ? parseFloat(bdnCustomEfCh4) : null,
      custom_ef_n2o: bdnCustomEfN2o.trim() !== '' ? parseFloat(bdnCustomEfN2o) : null,
      remarks: bdnRemarks.trim() || undefined,
    };

    onUpdateShip({
      ...ship,
      emissionProfile: profile,
      bunkerDeliveryNotes: [newBdn, ...bdns],
    });
    setIsEntryModalOpen(false);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const updatedProfile: VesselEmissionProfile = {
      ...profile,
      ship_type: profShipType.trim() || profile.ship_type,
      gross_tonnage: parseFloat(profGt) || profile.gross_tonnage,
      net_tonnage: parseFloat(profNt) || profile.net_tonnage,
      deadweight_tonnage: parseFloat(profDwt) || profile.deadweight_tonnage,
      eedi_eexi_value: profEedi.trim() !== '' ? parseFloat(profEedi) : undefined,
      monitoring_method: profMethod,
      lng_methane_slip_percent: parseFloat(profLngSlip) || 0,
      initial_rob: profInitialRob,
    };

    onUpdateShip({
      ...ship,
      emissionProfile: updatedProfile,
    });
    setIsProfileModalOpen(false);
  };

  const handleDeleteReport = (reportId: string) => {
    onUpdateShip({
      ...ship,
      operationalReports: reports.filter((r) => r.id !== reportId),
    });
  };

  const handleDeleteBdn = (bdnId: string) => {
    onUpdateShip({
      ...ship,
      bunkerDeliveryNotes: bdns.filter((b) => b.id !== bdnId),
    });
  };

  // Current Year Summaries
  const activeYear = calc.availableYears.includes(selectedYear)
    ? selectedYear
    : calc.availableYears[0];
  const mrvSummary = calc.euMrvByYear[activeYear];
  const dcsSummary = calc.imoDcsByYear[activeYear];

  const filteredSegments = useMemo(() => {
    return calc.segments.filter((seg) => {
      if (seg.year !== activeYear) return false;
      if (scopeFilter === 'mrv_only' && !seg.isEuMrvApplicable) return false;
      if (validationFilter !== 'all' && seg.validationStatus !== validationFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const hit =
          seg.voyageNumber.toLowerCase().includes(q) ||
          seg.fromPort.toLowerCase().includes(q) ||
          seg.toPort.toLowerCase().includes(q) ||
          seg.fromPortName.toLowerCase().includes(q) ||
          seg.toPortName.toLowerCase().includes(q) ||
          seg.scope.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [calc.segments, activeYear, scopeFilter, validationFilter, searchTerm]);

  const yearIssues = useMemo(
    () => calc.validationIssues.filter((i) => new Date(i.timestampUtc).getUTCFullYear() === activeYear),
    [calc.validationIssues, activeYear]
  );

  // Export Handlers
  const fileBase = `Taneet_MRV_DCS_${ship.name.replace(/\s+/g, '_')}_${activeYear}`;

  const handleExportExcel = () => {
    const xml = buildVerifierExcelWorkbookXml(ship, profile, calc, bdns, activeYear);
    triggerFileDownload(xml, `${fileBase}_Verifier_Report.xls`, 'application/vnd.ms-excel;charset=utf-8');
    setIsExportMenuOpen(false);
  };

  const handleExportCsv = () => {
    const csv = buildLedgerCsv(calc, activeYear);
    triggerFileDownload(csv, `${fileBase}_Ledger.csv`, 'text/csv;charset=utf-8');
    setIsExportMenuOpen(false);
  };

  const handleExportThetisJson = () => {
    const payload = buildThetisMrvJson(ship, profile, calc, bdns, activeYear);
    triggerFileDownload(
      JSON.stringify(payload, null, 2),
      `${fileBase}_THETIS-MRV.json`,
      'application/json;charset=utf-8'
    );
    setIsExportMenuOpen(false);
  };

  const handleExportThetisXml = () => {
    const xml = buildThetisMrvXml(ship, profile, calc, bdns, activeYear);
    triggerFileDownload(xml, `${fileBase}_THETIS-MRV.xml`, 'application/xml;charset=utf-8');
    setIsExportMenuOpen(false);
  };

  const renderScopeBadge = (seg: LedgerSegment) => {
    if (seg.segmentType === 'PORT_STAY') {
      return seg.isEuMrvApplicable ? (
        <span className="px-2 py-0.5 rounded-full bg-[#7b0b76]/15 text-[#7b0b76] border border-[#7b0b76]/35 font-extrabold text-[9.5px] uppercase whitespace-nowrap">
          EEA Port • 100% ETS
        </span>
      ) : (
        <span className="px-2 py-0.5 rounded-full bg-[var(--color-surface)] text-[var(--text-muted)] border border-[var(--color-glass-border)] font-bold text-[9.5px] uppercase whitespace-nowrap">
          Non-EEA Port • 0%
        </span>
      );
    }

    switch (seg.scope) {
      case 'INTRA_EEA':
        return (
          <span className="px-2 py-0.5 rounded-full bg-[#7b0b76]/15 text-[#7b0b76] border border-[#7b0b76]/35 font-extrabold text-[9.5px] uppercase whitespace-nowrap">
            Intra-EEA • 100%
          </span>
        );
      case 'INCOMING_EEA':
        return (
          <span className="px-2 py-0.5 rounded-full bg-[#28ada4]/15 text-[#28ada4] border border-[#28ada4]/35 font-extrabold text-[9.5px] uppercase whitespace-nowrap">
            Incoming EEA • 50%
          </span>
        );
      case 'OUTGOING_EEA':
        return (
          <span className="px-2 py-0.5 rounded-full bg-[#28ada4]/15 text-[#28ada4] border border-[#28ada4]/35 font-extrabold text-[9.5px] uppercase whitespace-nowrap">
            Outgoing EEA • 50%
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-full bg-[var(--color-surface)] text-[var(--text-muted)] border border-[var(--color-glass-border)] font-bold text-[9.5px] uppercase whitespace-nowrap">
            Non-EEA • 0%
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* ===================================================================== */}
      {/* 1. COMPLIANCE HEADER BANNER                                           */}
      {/* ===================================================================== */}
      <div className="mozuk-glass-card rounded-2xl p-5 sm:p-6 relative shadow-xl border border-[var(--color-glass-border)]">
        <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            <div className="p-3 sm:p-3.5 rounded-2xl bg-[#28ada4]/15 text-[#28ada4] border border-[#28ada4]/30 shrink-0 shadow-sm">
              <Gauge className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-['Montserrat',sans-serif] font-black text-lg sm:text-xl text-[var(--text-main)] tracking-tight">
                  EU MRV &amp; IMO DCS (SEEMP Part II)
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-[#28ada4]/15 text-[#28ada4] border border-[#28ada4]/30 text-[10px] font-extrabold uppercase tracking-wide whitespace-nowrap">
                  Reg. (EU) 2015/757 &amp; 2023/957
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#7b0b76]/15 text-[#7b0b76] border border-[#7b0b76]/30 text-[10px] font-extrabold uppercase tracking-wide whitespace-nowrap">
                  EU ETS &amp; MARPOL Annex VI Reg. 27
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] max-w-3xl leading-relaxed">
                Automated deterministic emissions ledger for <strong className="text-[var(--text-main)]">{ship.name}</strong> ({profile.imo_number}) — DWT{' '}
                <strong className="font-mono text-[var(--text-main)]">{profile.deadweight_tonnage.toLocaleString()} MT</strong> •{' '}
                Monitoring: <strong className="text-[#28ada4]">{profile.monitoring_method.replace(/_/g, ' ')}</strong> • IPCC AR5 GWP100.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Vessel Profile & ROB Settings */}
            <button
              type="button"
              onClick={openProfileModal}
              className="px-3.5 py-2.5 rounded-full btn-mozuk-secondary font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              title="Configure vessel emission particulars, monitoring method & initial ROB"
            >
              <Settings2 className="w-4 h-4 text-[#28ada4]" /> Profile &amp; ROB
            </button>

            {/* Export Dropdown */}
            <div className="relative">
              <button
                ref={exportBtnRef}
                type="button"
                onClick={() => setIsExportMenuOpen((prev) => !prev)}
                className="px-4 py-2.5 rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-950 font-bold text-xs flex items-center gap-2 shadow-sm hover:opacity-90 transition cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#28ada4]" />
                <span>Verifier Exports</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-80" />
              </button>

              {isExportMenuOpen &&
                typeof document !== 'undefined' &&
                createPortal(
                  <>
                    <div
                      className="fixed inset-0 z-[998]"
                      onClick={() => setIsExportMenuOpen(false)}
                    />
                    <div
                      style={{ top: `${exportMenuPos.top}px`, left: `${exportMenuPos.left}px` }}
                      className="fixed w-72 rounded-2xl bg-[var(--color-bg-alt)] border border-[var(--color-glass-border-hover)] shadow-2xl p-2 z-[999] text-xs space-y-1"
                    >
                      <div className="px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--color-glass-border)]">
                        Reporting Year {activeYear}
                      </div>
                      <button
                        type="button"
                        onClick={handleExportExcel}
                        className="w-full px-3 py-2 rounded-xl hover:bg-[#28ada4]/12 text-left flex items-center gap-2.5 transition cursor-pointer"
                      >
                        <FileSpreadsheet className="w-4 h-4 text-[#28ada4] shrink-0" />
                        <div>
                          <div className="font-extrabold text-[var(--text-main)]">Excel Verifier Workbook (.xls)</div>
                          <div className="text-[10px] text-[var(--text-muted)]">3 tabs: Voyage, Port Stay &amp; BDN Log</div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={handleExportCsv}
                        className="w-full px-3 py-2 rounded-xl hover:bg-[#28ada4]/12 text-left flex items-center gap-2.5 transition cursor-pointer"
                      >
                        <FileText className="w-4 h-4 text-[#28ada4] shrink-0" />
                        <div>
                          <div className="font-extrabold text-[var(--text-main)]">Flat Ledger CSV (.csv)</div>
                          <div className="text-[10px] text-[var(--text-muted)]">All voyages &amp; port stays for {activeYear}</div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={handleExportThetisJson}
                        className="w-full px-3 py-2 rounded-xl hover:bg-[#7b0b76]/12 text-left flex items-center gap-2.5 transition cursor-pointer"
                      >
                        <FileCode2 className="w-4 h-4 text-[#7b0b76] shrink-0" />
                        <div>
                          <div className="font-extrabold text-[var(--text-main)]">THETIS-MRV Structured JSON</div>
                          <div className="text-[10px] text-[var(--text-muted)]">EMSA / verifier-ready JSON schema</div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={handleExportThetisXml}
                        className="w-full px-3 py-2 rounded-xl hover:bg-[#7b0b76]/12 text-left flex items-center gap-2.5 transition cursor-pointer"
                      >
                        <FileCode2 className="w-4 h-4 text-[#7b0b76] shrink-0" />
                        <div>
                          <div className="font-extrabold text-[var(--text-main)]">THETIS-MRV Structured XML</div>
                          <div className="text-[10px] text-[var(--text-muted)]">Mandatory fields XML for upload</div>
                        </div>
                      </button>
                    </div>
                  </>,
                  document.body
                )}
            </div>

            {/* Quick Log Entry Button */}
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => openEntryModal('event')}
              className="px-4 py-2.5 rounded-full btn-mozuk-primary font-bold text-xs flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Log Event / BDN
            </motion.button>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 2. FOUR KPI SUMMARY CARDS                                             */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 text-xs">
        {/* Card 1: YTD EU MRV CO2e */}
        <div className="mozuk-glass-card p-4.5 rounded-xl border border-[#28ada4]/30 bg-[#28ada4]/5">
          <div className="text-[#28ada4] font-bold text-[10.5px] uppercase tracking-wider flex items-center justify-between">
            <span>YTD EU MRV CO₂e ({activeYear})</span>
            <Globe className="w-4 h-4" />
          </div>
          <div className="font-extrabold text-[var(--text-main)] text-2xl font-mono mt-1.5">
            {(mrvSummary?.emissions.co2e_mt ?? 0).toLocaleString(undefined, { maximumFractionDigits: 1 })}{' '}
            <span className="text-xs font-bold text-[#28ada4]">MT</span>
          </div>
          <div className="text-[10.5px] text-[var(--text-muted)] mt-1 font-medium">
            CO₂: {(mrvSummary?.emissions.co2_mt ?? 0).toFixed(1)} • Sea: {(mrvSummary?.emissionsAtSea.co2e_mt ?? 0).toFixed(1)} • Berth:{' '}
            {(mrvSummary?.emissionsAtBerth.co2e_mt ?? 0).toFixed(1)}
          </div>
        </div>

        {/* Card 2: YTD EU ETS Surrender Obligation */}
        <div className="mozuk-glass-card p-4.5 rounded-xl border border-[#7b0b76]/35 bg-[#7b0b76]/8">
          <div className="text-[#7b0b76] font-bold text-[10.5px] uppercase tracking-wider flex items-center justify-between">
            <span>YTD EU ETS Surrender Obligation</span>
            <Flame className="w-4 h-4" />
          </div>
          <div className="font-extrabold text-[#7b0b76] text-2xl font-mono mt-1.5">
            {(mrvSummary?.euEtsSurrenderCo2eMt ?? 0).toLocaleString(undefined, { maximumFractionDigits: 1 })}{' '}
            <span className="text-xs font-bold">EUA MT</span>
          </div>
          <div className="text-[10.5px] text-[var(--text-muted)] mt-1 font-medium">
            100% Intra-EEA &amp; EEA Ports • 50% In/Out EEA
          </div>
        </div>

        {/* Card 3: YTD IMO DCS Total Fuel */}
        <div className="mozuk-glass-card p-4.5 rounded-xl border border-[var(--color-glass-border)]">
          <div className="text-[var(--text-muted)] font-bold text-[10.5px] uppercase tracking-wider flex items-center justify-between">
            <span>YTD IMO DCS Total Fuel</span>
            <Fuel className="w-4 h-4 text-[#28ada4]" />
          </div>
          <div className="font-extrabold text-[var(--text-main)] text-2xl font-mono mt-1.5">
            {(dcsSummary?.totalFuelMt ?? 0).toLocaleString(undefined, { maximumFractionDigits: 1 })}{' '}
            <span className="text-xs font-bold text-[var(--text-muted)]">MT</span>
          </div>
          <div className="text-[10.5px] text-[var(--text-muted)] mt-1 font-medium">
            {(dcsSummary?.totalDistanceNm ?? 0).toLocaleString()} NM • {(dcsSummary?.totalHoursUnderway ?? 0).toLocaleString()}h underway (All Voyages)
          </div>
        </div>

        {/* Card 4: Carbon Intensity */}
        <div className="mozuk-glass-card p-4.5 rounded-xl border border-[var(--color-glass-border)]">
          <div className="text-[var(--text-muted)] font-bold text-[10.5px] uppercase tracking-wider flex items-center justify-between">
            <span>Avg Carbon Intensity (EEOI)</span>
            <Navigation className="w-4 h-4 text-[#28ada4]" />
          </div>
          <div className="font-extrabold text-[var(--text-main)] text-2xl font-mono mt-1.5">
            {dcsSummary?.avgGCo2PerTnm !== null && dcsSummary?.avgGCo2PerTnm !== undefined
              ? dcsSummary.avgGCo2PerTnm.toFixed(2)
              : '—'}{' '}
            <span className="text-xs font-bold text-[#28ada4]">g CO₂/t·nm</span>
          </div>
          <div className="text-[10.5px] text-[var(--text-muted)] mt-1 font-medium">
            {dcsSummary?.avgGFuelPerTnm !== null && dcsSummary?.avgGFuelPerTnm !== undefined
              ? `${dcsSummary.avgGFuelPerTnm.toFixed(2)} g fuel/t·nm`
              : 'No cargo transport work yet'}
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 3. SUB-VIEW SWITCHER & PRE-VERIFICATION STATUS PILL                   */}
      {/* ===================================================================== */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center p-1 rounded-xl bg-[var(--color-bg-alt)] border border-[var(--color-glass-border)] text-xs font-bold">
          {[
            { id: 'ledger' as const, label: 'Voyage & Port Stay Ledger' },
            { id: 'events_bdns' as const, label: `Events (${reports.length}) & BDNs (${bdns.length})` },
            { id: 'breakdown' as const, label: 'IMO DCS & MRV Breakdown' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubView(tab.id)}
              className={`px-3.5 py-2 rounded-lg transition cursor-pointer whitespace-nowrap ${
                subView === tab.id
                  ? 'bg-[#28ada4] text-white shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Pre-Verification Status Pill */}
        <button
          type="button"
          onClick={() => {
            if (yearIssues.length > 0) {
              setSubView('events_bdns');
            }
          }}
          className={`px-3.5 py-2 rounded-full border text-xs font-extrabold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition ${
            yearIssues.length === 0
              ? 'bg-[#28ada4]/12 border-[#28ada4]/35 text-[#28ada4]'
              : 'bg-[#7b0b76]/12 border-[#7b0b76]/40 text-[#7b0b76]'
          }`}
        >
          {yearIssues.length === 0 ? (
            <>
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Pre-Verification Ready • 0 Flags ({activeYear})</span>
            </>
          ) : (
            <>
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                {yearIssues.length} Pre-Verification {yearIssues.length === 1 ? 'Flag' : 'Flags'} ({activeYear})
              </span>
            </>
          )}
        </button>
      </div>

      {/* ===================================================================== */}
      {/* SUB-VIEW A: VOYAGE & PORT STAY LEDGER TABLE                           */}
      {/* ===================================================================== */}
      {subView === 'ledger' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="mozuk-glass-card rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              {/* Search */}
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search voyage, UN/LOCODE, port..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-[var(--color-bg-alt)] border border-[var(--color-glass-border)] rounded-xl pl-9 pr-3 py-2 text-xs text-[var(--text-main)]"
                />
              </div>

              {/* Year Filter */}
              <select
                value={activeYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
                className="bg-[var(--color-bg-alt)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs font-bold text-[var(--text-main)] cursor-pointer"
              >
                {calc.availableYears.map((y) => (
                  <option key={y} value={y}>
                    Year {y}
                  </option>
                ))}
              </select>

              {/* Scope Filter */}
              <select
                value={scopeFilter}
                onChange={(e) => setScopeFilter(e.target.value as 'all' | 'mrv_only')}
                className="bg-[var(--color-bg-alt)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs font-bold text-[var(--text-main)] cursor-pointer"
              >
                <option value="all">All Voyages &amp; Ports (IMO DCS)</option>
                <option value="mrv_only">EU MRV Scope Only (EEA)</option>
              </select>

              {/* Validation Status Filter */}
              <select
                value={validationFilter}
                onChange={(e) => setValidationFilter(e.target.value as 'all' | 'VERIFIED_OK' | 'NEEDS_REVIEW')}
                className="bg-[var(--color-bg-alt)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs font-bold text-[var(--text-main)] cursor-pointer"
              >
                <option value="all">All Validation Statuses</option>
                <option value="VERIFIED_OK">Verified OK</option>
                <option value="NEEDS_REVIEW">Needs Review</option>
              </select>
            </div>

            {(searchTerm !== '' || scopeFilter !== 'all' || validationFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setScopeFilter('all');
                  setValidationFilter('all');
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-800/70 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer self-start lg:self-auto"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            )}
          </div>

          {/* Ledger Table */}
          <div className="mozuk-glass-card rounded-2xl overflow-hidden shadow-xl border border-[var(--color-glass-border)]">
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[1040px] text-left text-xs">
                <thead className="bg-[var(--color-bg-alt)] text-[var(--text-main)] text-[10px] uppercase border-b border-[var(--color-glass-border)] font-extrabold tracking-wider">
                  <tr>
                    <th className="py-3 px-3">Leg / Port</th>
                    <th className="py-3 px-3">Route (UN/LOCODE)</th>
                    <th className="py-3 px-2.5">Scope</th>
                    <th className="py-3 px-2.5 text-right">Distance</th>
                    <th className="py-3 px-2.5 text-right">Hours</th>
                    <th className="py-3 px-2.5 text-right">Fuel (MT)</th>
                    <th className="py-3 px-2.5 text-right">CO₂e (MT)</th>
                    <th className="py-3 px-2.5 text-right">ETS (EUA)</th>
                    <th className="py-3 px-2.5 text-right">Transport Work</th>
                    <th className="py-3 px-3 text-right">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-glass-border)]">
                  {filteredSegments.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-[var(--text-muted)] text-xs">
                        No voyage legs or port stays match your filters. Click <strong>"Log Event / BDN"</strong> to record Departure, Noon, or Arrival reports.
                      </td>
                    </tr>
                  ) : (
                    filteredSegments.map((seg) => {
                      const isExpanded = expandedSegmentId === seg.id;
                      return (
                        <React.Fragment key={seg.id}>
                          <tr
                            onClick={() => setExpandedSegmentId(isExpanded ? null : seg.id)}
                            className="hover:bg-[var(--color-glass-border)]/45 transition cursor-pointer"
                          >
                            {/* Leg / Port */}
                            <td className="py-3 px-3 align-top">
                              <div className="flex items-center gap-1.5">
                                {seg.segmentType === 'VOYAGE_LEG' ? (
                                  <ShipIcon className="w-3.5 h-3.5 text-[#28ada4] shrink-0" />
                                ) : (
                                  <Anchor className="w-3.5 h-3.5 text-[#7b0b76] shrink-0" />
                                )}
                                <span className="font-extrabold text-[var(--text-main)]">
                                  {seg.segmentType === 'VOYAGE_LEG' ? seg.voyageNumber : 'Port Stay'}
                                </span>
                                {seg.isOngoing && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#28ada4]/15 text-[#28ada4] text-[9px] font-extrabold uppercase">
                                    Active
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-[var(--text-muted)] font-mono mt-0.5">
                                {formatUtcShort(seg.startUtc)}
                              </div>
                            </td>

                            {/* Route */}
                            <td className="py-3 px-3 align-top">
                              {seg.segmentType === 'VOYAGE_LEG' ? (
                                <>
                                  <div className="font-mono font-extrabold text-[var(--text-main)]">
                                    {seg.fromPort} <span className="text-[#28ada4]">→</span> {seg.toPort}
                                  </div>
                                  <div className="text-[10px] text-[var(--text-muted)] truncate max-w-[200px]">
                                    {seg.fromPortName.split(' (')[0]} → {seg.toPortName.split(' (')[0]}
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="font-mono font-extrabold text-[var(--text-main)]">
                                    {seg.fromPort}
                                  </div>
                                  <div className="text-[10px] text-[var(--text-muted)] truncate max-w-[200px]">
                                    At Berth — {seg.fromPortName.split(' (')[0]}
                                  </div>
                                </>
                              )}
                            </td>

                            {/* Scope Badge */}
                            <td className="py-3 px-2.5 align-top">{renderScopeBadge(seg)}</td>

                            {/* Distance */}
                            <td className="py-3 px-2.5 align-top text-right font-mono font-bold text-[var(--text-main)]">
                              {seg.distanceNm > 0 ? `${seg.distanceNm.toLocaleString()} NM` : '—'}
                            </td>

                            {/* Hours */}
                            <td className="py-3 px-2.5 align-top text-right font-mono text-[var(--text-muted)] font-semibold">
                              {seg.hours.toFixed(1)}h
                            </td>

                            {/* Fuel Consumed */}
                            <td className="py-3 px-2.5 align-top text-right font-mono font-extrabold text-[#28ada4]">
                              {seg.fuelTotalMt.toFixed(2)}
                              <div className="text-[9.5px] font-normal text-[var(--text-muted)]">
                                {seg.segmentType === 'VOYAGE_LEG' ? 'At Sea' : 'At Berth'}
                              </div>
                            </td>

                            {/* CO2e */}
                            <td className="py-3 px-2.5 align-top text-right font-mono font-bold text-[var(--text-main)]">
                              {seg.emissions.co2e_mt.toFixed(2)}
                            </td>

                            {/* ETS Exposure */}
                            <td className="py-3 px-2.5 align-top text-right font-mono font-extrabold text-[#7b0b76]">
                              {seg.etsExposureCo2eMt > 0 ? seg.etsExposureCo2eMt.toFixed(2) : '0.00'}
                            </td>

                            {/* Transport Work */}
                            <td className="py-3 px-2.5 align-top text-right font-mono">
                              {seg.transportWorkTnm > 0 ? (
                                <>
                                  <div className="font-bold text-[var(--text-main)]">
                                    {(seg.transportWorkTnm / 1_000_000).toFixed(2)}M t·nm
                                  </div>
                                  <div className="text-[9.5px] text-[#28ada4] font-bold">
                                    {seg.gCo2PerTnm?.toFixed(1)} g CO₂/t·nm
                                  </div>
                                </>
                              ) : (
                                <span className="text-[var(--text-muted)]">—</span>
                              )}
                            </td>

                            {/* Validation Status */}
                            <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
                                {seg.validationStatus === 'VERIFIED_OK' ? (
                                  <span className="px-2 py-0.5 rounded-full bg-[#28ada4]/15 text-[#28ada4] border border-[#28ada4]/30 font-extrabold text-[10px] inline-flex items-center gap-1 whitespace-nowrap">
                                    <CheckCircle2 className="w-3 h-3 shrink-0" /> Verified OK
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full bg-[#7b0b76]/15 text-[#7b0b76] border border-[#7b0b76]/35 font-extrabold text-[10px] inline-flex items-center gap-1 whitespace-nowrap">
                                    <AlertTriangle className="w-3 h-3 shrink-0" /> Needs Review ({seg.validationIssues.length})
                                  </span>
                                )}
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                                )}
                              </div>
                            </td>
                          </tr>

                          {/* Expanded Details Drawer */}
                          {isExpanded && (
                            <tr className="bg-[var(--color-bg-alt)]/75">
                              <td colSpan={10} className="px-5 py-4">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-[11px]">
                                  {/* Consumer Breakdown */}
                                  <div className="p-3 rounded-xl bg-[var(--color-surface)] border border-[var(--color-glass-border)] space-y-1.5">
                                    <div className="font-extrabold uppercase text-[10px] text-[#28ada4]">
                                      Fuel by Consumer (MT)
                                    </div>
                                    {CONSUMER_KEYS.map((c) => (
                                      <div key={c} className="flex justify-between font-mono">
                                        <span className="text-[var(--text-muted)]">{CONSUMER_LABELS[c]}:</span>
                                        <strong className="text-[var(--text-main)]">{seg.fuelByConsumer[c].toFixed(2)} MT</strong>
                                      </div>
                                    ))}
                                  </div>

                                  {/* Fuel Grade & GHG Gases */}
                                  <div className="p-3 rounded-xl bg-[var(--color-surface)] border border-[var(--color-glass-border)] space-y-1.5">
                                    <div className="font-extrabold uppercase text-[10px] text-[#28ada4]">
                                      GHG Breakdown (IPCC AR5)
                                    </div>
                                    <div className="flex justify-between font-mono">
                                      <span className="text-[var(--text-muted)]">CO₂:</span>
                                      <strong className="text-[var(--text-main)]">{seg.emissions.co2_mt.toFixed(3)} MT</strong>
                                    </div>
                                    <div className="flex justify-between font-mono">
                                      <span className="text-[var(--text-muted)]">CH₄ (×28 GWP):</span>
                                      <strong className="text-[var(--text-main)]">{seg.emissions.ch4_mt.toFixed(5)} MT</strong>
                                    </div>
                                    <div className="flex justify-between font-mono">
                                      <span className="text-[var(--text-muted)]">N₂O (×265 GWP):</span>
                                      <strong className="text-[var(--text-main)]">{seg.emissions.n2o_mt.toFixed(5)} MT</strong>
                                    </div>
                                    <div className="flex justify-between font-mono border-t border-[var(--color-glass-border)] pt-1">
                                      <span className="font-bold text-[#7b0b76]">Total CO₂e:</span>
                                      <strong className="text-[#7b0b76]">{seg.emissions.co2e_mt.toFixed(3)} MT</strong>
                                    </div>
                                  </div>

                                  {/* Pre-Verification Findings */}
                                  <div className="p-3 rounded-xl bg-[var(--color-surface)] border border-[var(--color-glass-border)] space-y-1.5">
                                    <div className="font-extrabold uppercase text-[10px] text-[#7b0b76]">
                                      Pre-Verification Sanity Audit
                                    </div>
                                    {seg.validationIssues.length === 0 ? (
                                      <div className="text-[#28ada4] font-semibold flex items-center gap-1.5 pt-1">
                                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                                        All ROB mass balance, timeline, speed &amp; cargo checks passed.
                                      </div>
                                    ) : (
                                      <ul className="space-y-1.5">
                                        {seg.validationIssues.map((issue) => (
                                          <li
                                            key={issue.id}
                                            className="p-2 rounded-lg bg-[#7b0b76]/10 border border-[#7b0b76]/30 text-[10.5px] text-[var(--text-main)]"
                                          >
                                            <span className="font-extrabold text-[#7b0b76] uppercase mr-1.5">
                                              [{issue.code.replace(/_/g, ' ')}]
                                            </span>
                                            {issue.message}
                                          </li>
                                        ))}
                                      </ul>
                                    )}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-VIEW B: OPERATIONAL EVENTS & BDN REGISTRY                         */}
      {/* ===================================================================== */}
      {subView === 'events_bdns' && (
        <div className="space-y-6">
          {/* Sanity Validation Summary Panel */}
          {yearIssues.length > 0 && (
            <div className="mozuk-glass-card rounded-2xl p-5 border border-[#7b0b76]/40 bg-[#7b0b76]/6 space-y-2.5">
              <div className="flex items-center gap-2 text-[#7b0b76] font-extrabold text-xs uppercase tracking-wider">
                <AlertTriangle className="w-4 h-4" /> Pre-Verification Sanity Warnings ({yearIssues.length})
              </div>
              <div className="space-y-1.5">
                {yearIssues.map((issue) => (
                  <div
                    key={issue.id}
                    className="p-2.5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-glass-border)] text-xs flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-mono font-bold text-[#28ada4] mr-2">{issue.voyageNumber}</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#7b0b76]/15 text-[#7b0b76] font-extrabold text-[10px] mr-2">
                        {issue.code.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[var(--text-main)]">{issue.message}</span>
                    </div>
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">
                      {formatUtcShort(issue.timestampUtc)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Operational Event Logs Table */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-['Montserrat',sans-serif] font-extrabold text-base text-[var(--text-main)] flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#28ada4]" /> Operational Reports ({reports.length})
              </h3>
              <button
                type="button"
                onClick={() => openEntryModal('event')}
                className="px-3.5 py-1.5 rounded-full btn-mozuk-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Event
              </button>
            </div>

            <div className="mozuk-glass-card rounded-2xl overflow-hidden border border-[var(--color-glass-border)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-xs">
                  <thead className="bg-[var(--color-bg-alt)] text-[var(--text-main)] text-[10px] uppercase border-b border-[var(--color-glass-border)] font-extrabold tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">Timestamp (UTC)</th>
                      <th className="py-2.5 px-2.5">Voyage</th>
                      <th className="py-2.5 px-2.5">Event</th>
                      <th className="py-2.5 px-2.5">Port / Position</th>
                      <th className="py-2.5 px-2.5 text-right">Dist / Hrs</th>
                      <th className="py-2.5 px-2.5 text-right">Cargo (MT)</th>
                      <th className="py-2.5 px-2.5 text-right">ROB Snapshot</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-glass-border)]">
                    {reports.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-[var(--text-muted)]">
                          No operational events logged yet.
                        </td>
                      </tr>
                    ) : (
                      [...reports]
                        .sort((a, b) => Date.parse(b.timestamp_utc) - Date.parse(a.timestamp_utc))
                        .map((rep) => {
                          const robEntries = FUEL_GRADES.filter(
                            (g) => rep.rob_snapshot?.[g] !== undefined
                          );
                          return (
                            <tr key={rep.id} className="hover:bg-[var(--color-glass-border)]/40 transition">
                              <td className="py-2.5 px-3 font-mono font-bold text-[var(--text-main)] whitespace-nowrap">
                                {formatUtcShort(rep.timestamp_utc)}
                              </td>
                              <td className="py-2.5 px-2.5 font-mono font-bold text-[#28ada4]">
                                {rep.voyage_number}
                              </td>
                              <td className="py-2.5 px-2.5">
                                <span className="px-2 py-0.5 rounded-full bg-[var(--color-bg-alt)] border border-[var(--color-glass-border)] font-extrabold text-[10px] text-[var(--text-main)]">
                                  {rep.event_type}
                                </span>
                              </td>
                              <td className="py-2.5 px-2.5 font-mono text-[11px] text-[var(--text-main)]">
                                {rep.port_un_locode ? (
                                  <span>
                                    {rep.port_un_locode}{' '}
                                    {isEeaPort(rep.port_un_locode) && (
                                      <span className="text-[9.5px] font-bold text-[#28ada4]">(EEA)</span>
                                    )}
                                  </span>
                                ) : rep.latitude != null && rep.longitude != null ? (
                                  `${rep.latitude.toFixed(2)}°, ${rep.longitude.toFixed(2)}°`
                                ) : (
                                  'At Sea'
                                )}
                              </td>
                              <td className="py-2.5 px-2.5 text-right font-mono text-[var(--text-main)]">
                                {rep.distance_over_ground_nm} NM / {rep.steaming_hours}h
                              </td>
                              <td className="py-2.5 px-2.5 text-right font-mono font-bold text-[var(--text-main)]">
                                {rep.cargo_carried_mt.toLocaleString()}
                              </td>
                              <td className="py-2.5 px-2.5 text-right font-mono text-[10.5px] text-[var(--text-muted)]">
                                {robEntries.map((g) => `${g}: ${rep.rob_snapshot[g]}`).join(' • ') || '—'}
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteReport(rep.id)}
                                  className="p-1 rounded bg-[#991b1b]/15 hover:bg-[#991b1b]/25 text-[#991b1b] dark:text-[#e05252] border border-[#991b1b]/30 cursor-pointer"
                                  title="Delete event"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Bunker Delivery Notes Table */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-['Montserrat',sans-serif] font-extrabold text-base text-[var(--text-main)] flex items-center gap-2">
                <Fuel className="w-4 h-4 text-[#7b0b76]" /> Bunker Delivery Notes (BDN Registry — {bdns.length})
              </h3>
              <button
                type="button"
                onClick={() => openEntryModal('bdn')}
                className="px-3.5 py-1.5 rounded-full btn-mozuk-purple text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add BDN
              </button>
            </div>

            <div className="mozuk-glass-card rounded-2xl overflow-hidden border border-[var(--color-glass-border)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-xs">
                  <thead className="bg-[var(--color-bg-alt)] text-[var(--text-main)] text-[10px] uppercase border-b border-[var(--color-glass-border)] font-extrabold tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">BDN Number</th>
                      <th className="py-2.5 px-2.5">Date (UTC)</th>
                      <th className="py-2.5 px-2.5">Port</th>
                      <th className="py-2.5 px-2.5">Fuel Grade</th>
                      <th className="py-2.5 px-2.5 text-right">Mass (MT)</th>
                      <th className="py-2.5 px-2.5 text-right">Density / Sulfur / LCV</th>
                      <th className="py-2.5 px-2.5">Custom EF Override</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-glass-border)]">
                    {bdns.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-[var(--text-muted)]">
                          No Bunker Delivery Notes recorded yet.
                        </td>
                      </tr>
                    ) : (
                      bdns.map((b) => (
                        <tr key={b.id} className="hover:bg-[var(--color-glass-border)]/40 transition">
                          <td className="py-2.5 px-3 font-mono font-extrabold text-[var(--text-main)]">
                            {b.bdn_number}
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-[var(--text-muted)]">
                            {formatUtcShort(b.bunkering_date_utc)}
                          </td>
                          <td className="py-2.5 px-2.5 font-mono font-bold text-[var(--text-main)]">
                            {b.port_un_locode}
                          </td>
                          <td className="py-2.5 px-2.5">
                            <span className="px-2 py-0.5 rounded-full bg-[#28ada4]/15 text-[#28ada4] border border-[#28ada4]/30 font-extrabold text-[10px]">
                              {b.fuel_grade}
                            </span>
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono font-extrabold text-[#28ada4]">
                            +{b.mass_mt.toFixed(2)} MT
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono text-[11px] text-[var(--text-muted)]">
                            {b.density_kg_m3} kg/m³ • {b.sulfur_percent}% S • {b.lcv_mj_kg} MJ/kg
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-[10.5px] text-[#7b0b76]">
                            {b.custom_ef_co2 != null ? `EF CO₂: ${b.custom_ef_co2}` : 'Default IPCC AR5'}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteBdn(b.id)}
                              className="p-1 rounded bg-[#991b1b]/15 hover:bg-[#991b1b]/25 text-[#991b1b] dark:text-[#e05252] border border-[#991b1b]/30 cursor-pointer"
                              title="Delete BDN"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-VIEW C: IMO DCS & EU MRV ANNUAL BREAKDOWN                         */}
      {/* ===================================================================== */}
      {subView === 'breakdown' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          {/* EU MRV & EU ETS Annual Summary */}
          <div className="mozuk-glass-card rounded-2xl p-6 border border-[#28ada4]/30 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--color-glass-border)] pb-3">
              <h3 className="font-['Montserrat',sans-serif] font-extrabold text-base text-[var(--text-main)] flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#28ada4]" /> EU MRV Summary ({activeYear})
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-[#28ada4]/15 text-[#28ada4] text-[10px] font-extrabold">
                EEA Voyages &amp; Ports
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-[var(--color-bg-alt)] border border-[var(--color-glass-border)]">
                <div className="text-[10px] uppercase font-bold text-[var(--text-muted)]">Fuel At Sea</div>
                <div className="text-lg font-mono font-extrabold text-[#28ada4] mt-0.5">
                  {(mrvSummary?.fuelAtSeaMt ?? 0).toFixed(2)} MT
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--color-bg-alt)] border border-[var(--color-glass-border)]">
                <div className="text-[10px] uppercase font-bold text-[var(--text-muted)]">Fuel At Berth (EEA)</div>
                <div className="text-lg font-mono font-extrabold text-[#7b0b76] mt-0.5">
                  {(mrvSummary?.fuelAtBerthMt ?? 0).toFixed(2)} MT
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                Fuel Consumption by Consumer (EU MRV Scope)
              </div>
              {CONSUMER_KEYS.map((c) => {
                const val = mrvSummary?.fuelByConsumer[c] ?? 0;
                const pct =
                  mrvSummary && mrvSummary.totalFuelMt > 0
                    ? Math.round((val / mrvSummary.totalFuelMt) * 100)
                    : 0;
                return (
                  <div key={c} className="space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span className="text-[var(--text-main)]">{CONSUMER_LABELS[c]}</span>
                      <span className="font-mono text-[#28ada4]">
                        {val.toFixed(2)} MT ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[var(--color-bg-alt)] overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full bg-[#28ada4] rounded-full transition-all duration-300"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* IMO DCS / SEEMP Part II Global Annual Summary */}
          <div className="mozuk-glass-card rounded-2xl p-6 border border-[#7b0b76]/30 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--color-glass-border)] pb-3">
              <h3 className="font-['Montserrat',sans-serif] font-extrabold text-base text-[var(--text-main)] flex items-center gap-2">
                <ShipIcon className="w-4 h-4 text-[#7b0b76]" /> IMO DCS / SEEMP Part II ({activeYear})
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-[#7b0b76]/15 text-[#7b0b76] text-[10px] font-extrabold">
                Global (EEA + Non-EEA)
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl bg-[var(--color-bg-alt)] border border-[var(--color-glass-border)]">
                <div className="text-[10px] uppercase font-bold text-[var(--text-muted)]">Total Fuel</div>
                <div className="text-base font-mono font-extrabold text-[var(--text-main)] mt-0.5">
                  {(dcsSummary?.totalFuelMt ?? 0).toFixed(1)} MT
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--color-bg-alt)] border border-[var(--color-glass-border)]">
                <div className="text-[10px] uppercase font-bold text-[var(--text-muted)]">Distance</div>
                <div className="text-base font-mono font-extrabold text-[#28ada4] mt-0.5">
                  {(dcsSummary?.totalDistanceNm ?? 0).toLocaleString()} NM
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--color-bg-alt)] border border-[var(--color-glass-border)]">
                <div className="text-[10px] uppercase font-bold text-[var(--text-muted)]">Underway</div>
                <div className="text-base font-mono font-extrabold text-[#7b0b76] mt-0.5">
                  {(dcsSummary?.totalHoursUnderway ?? 0).toFixed(1)}h
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                Global Annual Fuel Consumption by Grade (MT)
              </div>
              {FUEL_GRADES.map((g) => {
                const val = dcsSummary?.fuelByGrade[g] ?? 0;
                const pct =
                  dcsSummary && dcsSummary.totalFuelMt > 0
                    ? Math.round((val / dcsSummary.totalFuelMt) * 100)
                    : 0;
                return (
                  <div key={g} className="space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span className="text-[var(--text-main)]">{FUEL_GRADE_LABELS[g]}</span>
                      <span className="font-mono text-[#7b0b76]">
                        {val.toFixed(2)} MT ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[var(--color-bg-alt)] overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full bg-[#7b0b76] rounded-full transition-all duration-300"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PORTAL MODALS: QUICK LOG ENTRY (EVENT / BDN) & VESSEL PROFILE         */}
      {/* ===================================================================== */}
      {typeof document !== 'undefined' &&
        createPortal(
          <>
            {/* MODAL 1: QUICK LOG ENTRY (OPERATIONAL EVENT & BDN) */}
            <AnimatePresence>
              {isEntryModalOpen && (
                <div className="fixed inset-0 z-[999] flex items-center justify-center p-4">
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
                    onClick={() => setIsEntryModalOpen(false)}
                  />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 15 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 15 }}
                    transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                    className="relative z-10 bg-[var(--color-bg-alt)] border border-[var(--color-glass-border-hover)] rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]"
                  >
                    {/* Header */}
                    <div className="px-6 py-4 border-b border-[var(--color-glass-border)] flex items-center justify-between bg-[var(--color-surface)]">
                      <div>
                        <h3 className="font-['Montserrat',sans-serif] font-black text-[var(--text-main)] text-base flex items-center gap-2">
                          <Gauge className="w-5 h-5 text-[#28ada4]" /> Quick MRV / SEEMP Log Entry — {ship.name}
                        </h3>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          Log operational events or Bunker Delivery Notes with live ROB preview &amp; pre-verification checks
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsEntryModalOpen(false)}
                        className="text-[var(--text-muted)] hover:text-[var(--text-main)] p-1 cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Modal Mode Switcher */}
                    <div className="px-6 pt-3 pb-2 border-b border-[var(--color-glass-border)] bg-[var(--color-bg-alt)]">
                      <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--color-bg)] border border-[var(--color-glass-border)] text-xs font-extrabold">
                        <button
                          type="button"
                          onClick={() => setEntryModalTab('event')}
                          className={`py-2 rounded-lg transition cursor-pointer ${
                            entryModalTab === 'event'
                              ? 'bg-[#28ada4] text-white shadow-sm'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          }`}
                        >
                          Operational Event (Departure / Noon / Arrival)
                        </button>
                        <button
                          type="button"
                          onClick={() => setEntryModalTab('bdn')}
                          className={`py-2 rounded-lg transition cursor-pointer ${
                            entryModalTab === 'bdn'
                              ? 'bg-[#7b0b76] text-white shadow-sm'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          }`}
                        >
                          Bunker Delivery Note (BDN)
                        </button>
                      </div>
                    </div>

                    {entryModalTab === 'event' ? (
                      <form onSubmit={handleSaveEvent} className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
                        {/* Row 1: Event Type, Voyage No., Strict UTC Timestamp */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[var(--text-main)] font-bold mb-1">Event Type *</label>
                            <select
                              value={evType}
                              onChange={(e) => setEvType(e.target.value as OperationalEventType)}
                              className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs font-bold text-[var(--text-main)] cursor-pointer"
                            >
                              {EVENT_TYPES.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[var(--text-main)] font-bold mb-1">Voyage Number *</label>
                            <input
                              type="text"
                              value={evVoyage}
                              onChange={(e) => setEvVoyage(e.target.value)}
                              placeholder="e.g. VOY-2604"
                              required
                              className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs font-mono text-[var(--text-main)]"
                            />
                          </div>

                          <div>
                            <label className="block text-[var(--text-main)] font-bold mb-1">Timestamp (Strict UTC) *</label>
                            <input
                              type="datetime-local"
                              value={evTimestamp}
                              onChange={(e) => setEvTimestamp(e.target.value)}
                              required
                              className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs font-mono text-[var(--text-main)]"
                            />
                          </div>
                        </div>

                        {/* Row 2: Port UN/LOCODE, Lat/Lon, Distance, Hours, Cargo */}
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                          <div className="col-span-2">
                            <label className="block text-[var(--text-main)] font-bold mb-1 flex items-center justify-between">
                              <span>Port (UN/LOCODE)</span>
                              {evPortLocode.trim() && (
                                <span
                                  className={`text-[10px] font-extrabold ${
                                    isEeaPort(evPortLocode) ? 'text-[#28ada4]' : 'text-[var(--text-muted)]'
                                  }`}
                                >
                                  {getPortByLocode(evPortLocode)?.name || evPortLocode.toUpperCase()} •{' '}
                                  {isEeaPort(evPortLocode) ? 'EEA' : 'Non-EEA'}
                                </span>
                              )}
                            </label>
                            <input
                              type="text"
                              list="taneet-port-locodes"
                              value={evPortLocode}
                              onChange={(e) => setEvPortLocode(e.target.value.toUpperCase())}
                              placeholder={evType === 'NOON' ? 'Optional (At Sea)' : 'e.g. NLRTM, DEHAM, LBBEY'}
                              required={evType === 'DEPARTURE' || evType === 'ARRIVAL'}
                              className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs font-mono text-[var(--text-main)]"
                            />
                            <datalist id="taneet-port-locodes">
                              {PORT_REGISTRY.map((p) => (
                                <option key={p.un_locode} value={p.un_locode}>
                                  {p.name} ({p.country_code}) {p.is_eea ? '[EEA]' : '[Non-EEA]'}
                                </option>
                              ))}
                            </datalist>
                          </div>

                          <div>
                            <label className="block text-[var(--text-main)] font-bold mb-1">Distance (NM)</label>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={evDistanceNm}
                              onChange={(e) => setEvDistanceNm(e.target.value)}
                              className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs font-mono text-[var(--text-main)]"
                            />
                          </div>

                          <div>
                            <label className="block text-[var(--text-main)] font-bold mb-1">Steaming Hrs</label>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={evHours}
                              onChange={(e) => setEvHours(e.target.value)}
                              className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs font-mono text-[var(--text-main)]"
                            />
                          </div>

                          <div>
                            <label className="block text-[var(--text-main)] font-bold mb-1">Cargo (MT)</label>
                            <input
                              type="number"
                              step="1"
                              min="0"
                              value={evCargoMt}
                              onChange={(e) => setEvCargoMt(e.target.value)}
                              className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs font-mono text-[var(--text-main)]"
                            />
                          </div>
                        </div>

                        {/* Fuel Consumed by Consumer Matrix */}
                        <div className="p-3.5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-glass-border)] space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-[var(--text-main)] text-xs">
                              Fuel Consumed by Consumer (MT since last report)
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowAllFuelGrades((prev) => !prev)}
                              className="text-[11px] font-bold text-[#28ada4] hover:underline cursor-pointer"
                            >
                              {showAllFuelGrades ? 'Show Primary Grades' : 'Show Biofuel & Methanol'}
                            </button>
                          </div>

                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-[11px]">
                              <thead>
                                <tr className="text-[10px] uppercase text-[var(--text-muted)]">
                                  <th className="py-1 pr-2">Consumer</th>
                                  {activeGrades.map((g) => (
                                    <th key={g} className="py-1 px-1.5 text-center font-mono">
                                      {g}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--color-glass-border)]/60">
                                {CONSUMER_KEYS.map((c) => (
                                  <tr key={c}>
                                    <td className="py-1.5 pr-2 font-bold text-[var(--text-main)] whitespace-nowrap">
                                      {CONSUMER_LABELS[c]}
                                    </td>
                                    {activeGrades.map((g) => (
                                      <td key={g} className="py-1 px-1">
                                        <input
                                          type="number"
                                          step="0.01"
                                          min="0"
                                          placeholder="0"
                                          value={evFuelMatrix[c]?.[g] ?? ''}
                                          onChange={(e) => updateFuelCell(c, g, e.target.value)}
                                          className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-lg px-2 py-1 text-right font-mono text-xs text-[var(--text-main)]"
                                        />
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* Auto-Calculated ROB Preview & Reported ROB Snapshot */}
                        <div className="p-3.5 rounded-2xl bg-[#28ada4]/8 border border-[#28ada4]/30 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="font-extrabold text-[#28ada4] text-xs flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5" /> Auto-Calculated ROB Preview &amp; Reported ROB Snapshot (MT)
                            </div>
                            <button
                              type="button"
                              onClick={applyExpectedRobToForm}
                              className="px-2.5 py-1 rounded-lg bg-[#28ada4] text-white font-bold text-[10.5px] hover:opacity-90 cursor-pointer"
                            >
                              Auto-Fill Expected ROB
                            </button>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            {activeGrades.map((g) => (
                              <div
                                key={g}
                                className="p-2 rounded-xl bg-[var(--color-bg)] border border-[var(--color-glass-border)] space-y-1"
                              >
                                <div className="flex items-center justify-between text-[10px]">
                                  <span className="font-mono font-extrabold text-[var(--text-main)]">{g}</span>
                                  <span className="font-mono text-[#28ada4] font-bold">
                                    Exp: {liveRobPreview.expectedRob[g].toFixed(1)}
                                  </span>
                                </div>
                                <input
                                  type="number"
                                  step="0.1"
                                  min="0"
                                  placeholder={String(liveRobPreview.expectedRob[g])}
                                  value={evRobSnapshot[g] ?? ''}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setEvRobSnapshot((prev) => ({
                                      ...prev,
                                      [g]: val === '' ? undefined : parseFloat(val),
                                    }));
                                  }}
                                  className="w-full bg-[var(--color-bg-alt)] border border-[var(--color-glass-border)] rounded-lg px-2 py-1 text-right font-mono text-xs text-[var(--text-main)]"
                                />
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Live Pre-Verification Sanity Warnings */}
                        {liveValidationWarnings.length > 0 ? (
                          <div className="p-3.5 rounded-2xl bg-[#7b0b76]/12 border border-[#7b0b76]/40 space-y-1.5">
                            <div className="font-extrabold text-[#7b0b76] text-xs flex items-center gap-1.5">
                              <AlertTriangle className="w-4 h-4" /> Instant Pre-Verification Warnings ({liveValidationWarnings.length})
                            </div>
                            <ul className="space-y-1 text-[11px] text-[var(--text-main)]">
                              {liveValidationWarnings.map((w) => (
                                <li key={w.id}>
                                  <strong className="text-[#7b0b76]">[{w.code.replace(/_/g, ' ')}]</strong> {w.message}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : (
                          <div className="p-2.5 rounded-xl bg-[#28ada4]/10 border border-[#28ada4]/25 text-[#28ada4] text-[11px] font-bold flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>Pre-verification sanity checks passed (ROB balance, speed, timeline &amp; cargo OK).</span>
                          </div>
                        )}

                        {/* Footer */}
                        <div className="pt-3 flex justify-end gap-2.5 border-t border-[var(--color-glass-border)]">
                          <button
                            type="button"
                            onClick={() => setIsEntryModalOpen(false)}
                            className="px-4 py-2 rounded-full btn-mozuk-secondary font-bold text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-5 py-2 rounded-full btn-mozuk-primary font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" /> Save Operational Report
                          </button>
                        </div>
                      </form>
                    ) : (
                      <form onSubmit={handleSaveBdn} className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[var(--text-main)] font-bold mb-1">BDN Number *</label>
                            <input
                              type="text"
                              value={bdnNumber}
                              onChange={(e) => setBdnNumber(e.target.value)}
                              required
                              className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                            />
                          </div>
                          <div>
                            <label className="block text-[var(--text-main)] font-bold mb-1">Bunkering Date (UTC) *</label>
                            <input
                              type="datetime-local"
                              value={bdnDateUtc}
                              onChange={(e) => setBdnDateUtc(e.target.value)}
                              required
                              className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                            />
                          </div>
                          <div>
                            <label className="block text-[var(--text-main)] font-bold mb-1">Port (UN/LOCODE) *</label>
                            <input
                              type="text"
                              list="taneet-port-locodes-bdn"
                              value={bdnPort}
                              onChange={(e) => setBdnPort(e.target.value.toUpperCase())}
                              required
                              className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                            />
                            <datalist id="taneet-port-locodes-bdn">
                              {PORT_REGISTRY.map((p) => (
                                <option key={p.un_locode} value={p.un_locode}>
                                  {p.name} ({p.country_code})
                                </option>
                              ))}
                            </datalist>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                          <div className="col-span-2">
                            <label className="block text-[var(--text-main)] font-bold mb-1">Fuel Grade *</label>
                            <select
                              value={bdnGrade}
                              onChange={(e) => setBdnGrade(e.target.value as FuelGrade)}
                              className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs font-bold text-[var(--text-main)] cursor-pointer"
                            >
                              {FUEL_GRADES.map((g) => (
                                <option key={g} value={g}>
                                  {FUEL_GRADE_LABELS[g]}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[var(--text-main)] font-bold mb-1">Mass (MT) *</label>
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              value={bdnMassMt}
                              onChange={(e) => setBdnMassMt(e.target.value)}
                              required
                              placeholder="e.g. 250"
                              className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                            />
                          </div>
                          <div>
                            <label className="block text-[var(--text-main)] font-bold mb-1">Density (kg/m³)</label>
                            <input
                              type="number"
                              step="0.1"
                              value={bdnDensity}
                              onChange={(e) => setBdnDensity(e.target.value)}
                              className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                            />
                          </div>
                          <div>
                            <label className="block text-[var(--text-main)] font-bold mb-1">Sulfur (%)</label>
                            <input
                              type="number"
                              step="0.01"
                              value={bdnSulfur}
                              onChange={(e) => setBdnSulfur(e.target.value)}
                              className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[var(--text-main)] font-bold mb-1">Lower Calorific Value (LCV MJ/kg)</label>
                            <input
                              type="number"
                              step="0.1"
                              value={bdnLcv}
                              onChange={(e) => setBdnLcv(e.target.value)}
                              className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                            />
                          </div>
                          <div>
                            <label className="block text-[var(--text-main)] font-bold mb-1">Bunker Supplier</label>
                            <input
                              type="text"
                              value={bdnSupplier}
                              onChange={(e) => setBdnSupplier(e.target.value)}
                              placeholder="e.g. Shell Marine Fuels"
                              className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs text-[var(--text-main)]"
                            />
                          </div>
                        </div>

                        {/* Optional Certified Biofuel / Blend EF Overrides */}
                        <div className="p-3.5 rounded-2xl bg-[#7b0b76]/8 border border-[#7b0b76]/30 space-y-2">
                          <div className="font-extrabold text-[#7b0b76] text-xs">
                            Optional Custom Emission Factor Overrides (Certified Biofuels / Blends)
                          </div>
                          <div className="grid grid-cols-3 gap-3">
                            <div>
                              <label className="block text-[var(--text-muted)] font-bold mb-1">Custom EF CO₂</label>
                              <input
                                type="number"
                                step="0.0001"
                                placeholder="Default"
                                value={bdnCustomEfCo2}
                                onChange={(e) => setBdnCustomEfCo2(e.target.value)}
                                className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-1.5 font-mono text-xs text-[var(--text-main)]"
                              />
                            </div>
                            <div>
                              <label className="block text-[var(--text-muted)] font-bold mb-1">Custom EF CH₄</label>
                              <input
                                type="number"
                                step="0.00001"
                                placeholder="Default"
                                value={bdnCustomEfCh4}
                                onChange={(e) => setBdnCustomEfCh4(e.target.value)}
                                className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-1.5 font-mono text-xs text-[var(--text-main)]"
                              />
                            </div>
                            <div>
                              <label className="block text-[var(--text-muted)] font-bold mb-1">Custom EF N₂O</label>
                              <input
                                type="number"
                                step="0.00001"
                                placeholder="Default"
                                value={bdnCustomEfN2o}
                                onChange={(e) => setBdnCustomEfN2o(e.target.value)}
                                className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-1.5 font-mono text-xs text-[var(--text-main)]"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="pt-3 flex justify-end gap-2.5 border-t border-[var(--color-glass-border)]">
                          <button
                            type="button"
                            onClick={() => setIsEntryModalOpen(false)}
                            className="px-4 py-2 rounded-full btn-mozuk-secondary font-bold text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-5 py-2 rounded-full btn-mozuk-purple font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" /> Save BDN Record
                          </button>
                        </div>
                      </form>
                    )}
                  </motion.div>
                </div>
              )}
            </AnimatePresence>

            {/* MODAL 2: VESSEL EMISSION PROFILE & INITIAL ROB */}
            <AnimatePresence>
              {isProfileModalOpen && (
                <div className="fixed inset-0 z-[999] flex items-center justify-center p-4">
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
                    onClick={() => setIsProfileModalOpen(false)}
                  />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 15 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 15 }}
                    className="relative z-10 bg-[var(--color-bg-alt)] border border-[var(--color-glass-border-hover)] rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
                  >
                    <div className="px-6 py-4 border-b border-[var(--color-glass-border)] flex items-center justify-between bg-[var(--color-surface)]">
                      <div>
                        <h3 className="font-['Montserrat',sans-serif] font-black text-[var(--text-main)] text-base flex items-center gap-2">
                          <Settings2 className="w-5 h-5 text-[#28ada4]" /> Vessel Emission Profile — {ship.name}
                        </h3>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          SEEMP Part II particulars, MRV monitoring method, LNG methane slip %, and initial ROB baseline
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsProfileModalOpen(false)}
                        className="text-[var(--text-muted)] hover:text-[var(--text-main)] p-1 cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <form onSubmit={handleSaveProfile} className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block font-bold text-[var(--text-main)] mb-1">Ship Type</label>
                          <input
                            type="text"
                            value={profShipType}
                            onChange={(e) => setProfShipType(e.target.value)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs text-[var(--text-main)]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-[var(--text-main)] mb-1">Gross Tonnage (GT)</label>
                          <input
                            type="number"
                            value={profGt}
                            onChange={(e) => setProfGt(e.target.value)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-[var(--text-main)] mb-1">Net Tonnage (NT)</label>
                          <input
                            type="number"
                            value={profNt}
                            onChange={(e) => setProfNt(e.target.value)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-[var(--text-main)] mb-1">Deadweight (DWT MT)</label>
                          <input
                            type="number"
                            value={profDwt}
                            onChange={(e) => setProfDwt(e.target.value)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-[var(--text-main)] mb-1">EEDI / EEXI (g CO₂/t·nm)</label>
                          <input
                            type="number"
                            step="0.01"
                            value={profEedi}
                            onChange={(e) => setProfEedi(e.target.value)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-[var(--text-main)] mb-1">LNG Methane Slip (% C_slip)</label>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="10"
                            value={profLngSlip}
                            onChange={(e) => setProfLngSlip(e.target.value)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block font-bold text-[var(--text-main)] mb-1">EU MRV Monitoring Method</label>
                        <select
                          value={profMethod}
                          onChange={(e) => setProfMethod(e.target.value as MonitoringMethod)}
                          className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs font-bold text-[var(--text-main)] cursor-pointer"
                        >
                          {MONITORING_METHODS.map((m) => (
                            <option key={m.value} value={m.value}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-glass-border)] space-y-2">
                        <div className="font-extrabold text-[var(--text-main)] text-xs">
                          Initial ROB Baseline (Metric Tonnes at Start of Period)
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                          {FUEL_GRADES.map((g) => (
                            <div key={g}>
                              <label className="block text-[10px] font-mono font-bold text-[var(--text-muted)] mb-1">
                                {g}
                              </label>
                              <input
                                type="number"
                                step="0.1"
                                min="0"
                                placeholder="0"
                                value={profInitialRob[g] ?? ''}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setProfInitialRob((prev) => ({
                                    ...prev,
                                    [g]: v === '' ? undefined : parseFloat(v),
                                  }));
                                }}
                                className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-lg px-2.5 py-1.5 font-mono text-xs text-[var(--text-main)]"
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="pt-3 flex justify-end gap-2.5 border-t border-[var(--color-glass-border)]">
                        <button
                          type="button"
                          onClick={() => setIsProfileModalOpen(false)}
                          className="px-4 py-2 rounded-full btn-mozuk-secondary font-bold text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2 rounded-full btn-mozuk-primary font-bold text-xs cursor-pointer"
                        >
                          Save Emission Profile
                        </button>
                      </div>
                    </form>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </>,
          document.body
        )}
    </div>
  );
};
