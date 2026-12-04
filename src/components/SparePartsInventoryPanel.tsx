import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MachinerySystemCategory,
  OnboardMachine,
  Ship,
  SparePartItem,
} from '../types/vessel';
import { getTodayDDMMYYYY } from '../utils/dateFormatter';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cog,
  MapPin,
  Minus,
  Package,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';

const MACHINERY_CATEGORIES: MachinerySystemCategory[] = [
  'Main Propulsion',
  'Auxiliary Power',
  'Boilers & Steam',
  'Deck & Cargo Machinery',
  'Pumps & Purifiers',
  'Steering & Navigation',
  'Safety & Environmental',
];

interface SparePartsInventoryPanelProps {
  ship: Ship;
  onUpdateShip: (updatedShip: Ship) => void;
  onQuickRequisition?: (part: SparePartItem, machine: OnboardMachine) => void;
}

export const SparePartsInventoryPanel: React.FC<SparePartsInventoryPanelProps> = ({
  ship,
  onUpdateShip,
  onQuickRequisition,
}) => {
  const machines: OnboardMachine[] = ship.machines || [];
  const spareParts: SparePartItem[] = ship.spareParts || [];

  // Filter & Accordion States
  const [searchTerm, setSearchTerm] = useState('');
  const [machineFilter, setMachineFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'low_stock' | 'out_of_stock' | 'critical'>('all');
  const [collapsedMachines, setCollapsedMachines] = useState<Record<string, boolean>>({});

  // Modals
  const [isAddMachineModalOpen, setIsAddMachineModalOpen] = useState(false);
  const [isAddPartModalOpen, setIsAddPartModalOpen] = useState(false);

  // Add Machine Form State
  const [machCode, setMachCode] = useState('');
  const [machName, setMachName] = useState('');
  const [machCategory, setMachCategory] = useState<MachinerySystemCategory>('Main Propulsion');
  const [machManufacturer, setMachManufacturer] = useState('');
  const [machModel, setMachModel] = useState('');
  const [machSerial, setMachSerial] = useState('');
  const [machLocation, setMachLocation] = useState('');
  const [machHours, setMachHours] = useState('');

  // Add Spare Part Form State
  const [partMachineId, setPartMachineId] = useState('');
  const [partName, setPartName] = useState('');
  const [partNumber, setPartNumber] = useState('');
  const [partMaker, setPartMaker] = useState('');
  const [partQty, setPartQty] = useState('2');
  const [partMinQty, setPartMinQty] = useState('2');
  const [partUnit, setPartUnit] = useState('pcs');
  const [partStorage, setPartStorage] = useState('');
  const [partCritical, setPartCritical] = useState(true);
  const [partRemarks, setPartRemarks] = useState('');

  // Stock status helper
  const getPartStatus = (part: SparePartItem): 'out_of_stock' | 'low_stock' | 'in_stock' => {
    if (part.quantityOnBoard <= 0) return 'out_of_stock';
    if (part.quantityOnBoard < part.minRequiredQty) return 'low_stock';
    return 'in_stock';
  };

  // KPIs
  const stats = useMemo(() => {
    const totalSkus = spareParts.length;
    const totalUnits = spareParts.reduce((acc, p) => acc + p.quantityOnBoard, 0);
    const outOfStockCount = spareParts.filter((p) => p.quantityOnBoard <= 0).length;
    const lowStockCount = spareParts.filter(
      (p) => p.quantityOnBoard > 0 && p.quantityOnBoard < p.minRequiredQty
    ).length;
    const criticalParts = spareParts.filter((p) => p.critical);
    const criticalShortages = criticalParts.filter((p) => p.quantityOnBoard < p.minRequiredQty).length;
    return {
      machineCount: machines.length,
      totalSkus,
      totalUnits,
      outOfStockCount,
      lowStockCount,
      alertCount: outOfStockCount + lowStockCount,
      criticalTotal: criticalParts.length,
      criticalShortages,
    };
  }, [machines, spareParts]);

  // Filtered Machine Index
  const indexedMachines = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();

    return machines
      .filter((m) => {
        if (machineFilter !== 'all' && m.id !== machineFilter) return false;
        if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
        return true;
      })
      .map((machine) => {
        const machineParts = spareParts.filter((p) => p.machineId === machine.id);
        const machineMatchesQuery =
          !q ||
          machine.code.toLowerCase().includes(q) ||
          machine.name.toLowerCase().includes(q) ||
          machine.manufacturer.toLowerCase().includes(q) ||
          machine.model.toLowerCase().includes(q) ||
          machine.location.toLowerCase().includes(q);

        const matchingParts = machineParts.filter((part) => {
          const status = getPartStatus(part);
          if (stockFilter === 'in_stock' && status !== 'in_stock') return false;
          if (stockFilter === 'low_stock' && status !== 'low_stock') return false;
          if (stockFilter === 'out_of_stock' && status !== 'out_of_stock') return false;
          if (stockFilter === 'critical' && !part.critical) return false;

          if (!q || machineMatchesQuery) return true;
          return (
            part.partName.toLowerCase().includes(q) ||
            part.partNumber.toLowerCase().includes(q) ||
            part.maker.toLowerCase().includes(q) ||
            part.storageLocation.toLowerCase().includes(q) ||
            (part.remarks && part.remarks.toLowerCase().includes(q))
          );
        });

        const shortageCount = machineParts.filter((p) => p.quantityOnBoard < p.minRequiredQty).length;

        return {
          machine,
          allPartsCount: machineParts.length,
          shortageCount,
          parts: matchingParts,
          shouldShow:
            matchingParts.length > 0 ||
            (stockFilter === 'all' && (!q || machineMatchesQuery)),
        };
      })
      .filter((entry) => entry.shouldShow);
  }, [machines, spareParts, searchTerm, machineFilter, categoryFilter, stockFilter]);

  const toggleMachineCollapse = (machineId: string) => {
    setCollapsedMachines((prev) => ({
      ...prev,
      [machineId]: !prev[machineId],
    }));
  };

  // Handlers
  const openAddPartModalForMachine = (machineId?: string) => {
    const targetMachine = machines.find((m) => m.id === machineId) || machines[0];
    setPartMachineId(targetMachine?.id || '');
    setPartMaker(targetMachine?.manufacturer || '');
    setPartName('');
    setPartNumber('');
    setPartQty('2');
    setPartMinQty('2');
    setPartUnit('pcs');
    setPartStorage('');
    setPartCritical(true);
    setPartRemarks('');
    setIsAddPartModalOpen(true);
  };

  const handleAddMachine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!machName.trim()) return;

    const newMachine: OnboardMachine = {
      id: `mach-${Date.now()}`,
      code: machCode.trim().toUpperCase() || `EQ-${String(machines.length + 1).padStart(2, '0')}`,
      name: machName.trim(),
      category: machCategory,
      manufacturer: machManufacturer.trim() || 'OEM Maker',
      model: machModel.trim() || 'Standard Model',
      serialNumber: machSerial.trim() || undefined,
      location: machLocation.trim() || 'Engine Room',
      runningHours: machHours ? parseInt(machHours, 10) : undefined,
    };

    onUpdateShip({
      ...ship,
      machines: [...machines, newMachine],
    });

    setMachCode('');
    setMachName('');
    setMachManufacturer('');
    setMachModel('');
    setMachSerial('');
    setMachLocation('');
    setMachHours('');
    setIsAddMachineModalOpen(false);
  };

  const handleDeleteMachine = (machineId: string) => {
    onUpdateShip({
      ...ship,
      machines: machines.filter((m) => m.id !== machineId),
      spareParts: spareParts.filter((p) => p.machineId !== machineId),
    });
  };

  const handleAddSparePart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partMachineId || !partName.trim()) return;

    const newPart: SparePartItem = {
      id: `sp-${Date.now()}`,
      machineId: partMachineId,
      partName: partName.trim(),
      partNumber: partNumber.trim() || `PN-${Date.now().toString().slice(-6)}`,
      maker: partMaker.trim() || machines.find((m) => m.id === partMachineId)?.manufacturer || 'OEM',
      quantityOnBoard: Math.max(0, parseInt(partQty, 10) || 0),
      minRequiredQty: Math.max(0, parseInt(partMinQty, 10) || 1),
      unit: partUnit.trim() || 'pcs',
      storageLocation: partStorage.trim() || 'Engine Room Store',
      critical: partCritical,
      lastUpdated: getTodayDDMMYYYY(),
      remarks: partRemarks.trim() || undefined,
    };

    onUpdateShip({
      ...ship,
      spareParts: [newPart, ...spareParts],
    });

    setIsAddPartModalOpen(false);
  };

  const handleAdjustStock = (partId: string, delta: number) => {
    onUpdateShip({
      ...ship,
      spareParts: spareParts.map((p) =>
        p.id === partId
          ? {
              ...p,
              quantityOnBoard: Math.max(0, p.quantityOnBoard + delta),
              lastUpdated: getTodayDDMMYYYY(),
            }
          : p
      ),
    });
  };

  const handleDeletePart = (partId: string) => {
    onUpdateShip({
      ...ship,
      spareParts: spareParts.filter((p) => p.id !== partId),
    });
  };

  const hasActiveFilters =
    searchTerm !== '' ||
    machineFilter !== 'all' ||
    categoryFilter !== 'all' ||
    stockFilter !== 'all';

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[var(--color-glass-border)] pb-3">
        <div>
          <h3 className="font-['Montserrat',sans-serif] font-extrabold text-base text-[var(--text-main)] flex items-center gap-2">
            <Package className="w-5 h-5 text-[#28ada4] shrink-0" />
            <span>Machine-Indexed Spare Parts Inventory</span>
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Every onboard spare part is indexed directly to its parent machinery, OEM part number, storage locker, and minimum ROB threshold.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsAddMachineModalOpen(true)}
            className="px-3.5 py-2 rounded-full btn-mozuk-secondary font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Cog className="w-3.5 h-3.5 text-[#28ada4]" /> Register Machine
          </button>
          <button
            type="button"
            onClick={() => openAddPartModalForMachine()}
            disabled={machines.length === 0}
            className="px-4 py-2 rounded-full btn-mozuk-primary font-bold text-xs flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" /> Add Spare Part
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 text-xs">
        <div className="mozuk-glass-card rounded-xl p-4 border border-[var(--color-glass-border)] flex items-center justify-between">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              Onboard Machinery Indexed
            </div>
            <div className="text-2xl font-mono font-extrabold text-[var(--text-main)] mt-1">
              {stats.machineCount}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
              Registered shipboard equipment
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#28ada4]/12 text-[#28ada4] border border-[#28ada4]/30">
            <Cog className="w-5 h-5" />
          </div>
        </div>

        <div className="mozuk-glass-card rounded-xl p-4 border border-[#28ada4]/30 bg-[#28ada4]/5 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#28ada4]">
              Total Spare Parts ROB
            </div>
            <div className="text-2xl font-mono font-extrabold text-[var(--text-main)] mt-1">
              {stats.totalUnits}{' '}
              <span className="text-xs font-bold text-[#28ada4]">units</span>
            </div>
            <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
              Across {stats.totalSkus} indexed SKUs
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#28ada4]/15 text-[#28ada4] border border-[#28ada4]/35">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div
          onClick={() =>
            setStockFilter((prev) => (prev === 'low_stock' ? 'all' : 'low_stock'))
          }
          className="mozuk-glass-card rounded-xl p-4 border border-[#7b0b76]/35 bg-[#7b0b76]/8 flex items-center justify-between cursor-pointer"
          title="Click to filter low stock spares"
        >
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#7b0b76]">
              Low / Out of Stock Alerts
            </div>
            <div className="text-2xl font-mono font-extrabold text-[#7b0b76] mt-1">
              {stats.alertCount}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
              {stats.outOfStockCount} out of stock • {stats.lowStockCount} low ROB
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#7b0b76]/15 text-[#7b0b76] border border-[#7b0b76]/35">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div
          onClick={() =>
            setStockFilter((prev) => (prev === 'critical' ? 'all' : 'critical'))
          }
          className="mozuk-glass-card rounded-xl p-4 border border-[var(--color-glass-border)] flex items-center justify-between cursor-pointer"
          title="Click to filter ISM critical spares"
        >
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              ISM Critical Spares
            </div>
            <div className="text-2xl font-mono font-extrabold text-[var(--text-main)] mt-1">
              {stats.criticalTotal}
            </div>
            <div className="text-[10px] mt-0.5 font-semibold text-[#28ada4]">
              {stats.criticalShortages === 0
                ? 'All critical spares at min ROB'
                : `${stats.criticalShortages} critical below min ROB`}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-[var(--color-surface)] text-[#28ada4] border border-[var(--color-glass-border)]">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="mozuk-glass-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search machine, part name, OEM PN, locker..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[var(--color-bg-alt)] border border-[var(--color-glass-border)] rounded-xl pl-9 pr-3 py-2 text-xs text-[var(--text-main)]"
            />
          </div>

          <select
            value={machineFilter}
            onChange={(e) => setMachineFilter(e.target.value)}
            className="bg-[var(--color-bg-alt)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs font-bold text-[var(--text-main)] cursor-pointer"
          >
            <option value="all">All Onboard Machines ({machines.length})</option>
            {machines.map((m) => (
              <option key={m.id} value={m.id}>
                [{m.code}] {m.name}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-[var(--color-bg-alt)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs font-bold text-[var(--text-main)] cursor-pointer"
          >
            <option value="all">All Machinery Systems</option>
            {MACHINERY_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value as any)}
            className="bg-[var(--color-bg-alt)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs font-bold text-[var(--text-main)] cursor-pointer"
          >
            <option value="all">All Stock Statuses</option>
            <option value="in_stock">In Stock</option>
            <option value="low_stock">Low Stock</option>
            <option value="out_of_stock">Out of Stock</option>
            <option value="critical">ISM Critical Only</option>
          </select>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              setMachineFilter('all');
              setCategoryFilter('all');
              setStockFilter('all');
            }}
            className="px-3 py-1.5 rounded-xl bg-slate-800/75 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        )}
      </div>

      {/* Machine-Indexed Spare Parts Accordion List */}
      {indexedMachines.length === 0 ? (
        <div className="mozuk-glass-card rounded-2xl p-10 text-center border border-[var(--color-glass-border)] text-[var(--text-muted)] text-xs">
          <Cog className="w-10 h-10 text-[#28ada4] mx-auto mb-2.5 opacity-60" />
          <div className="font-extrabold text-sm text-[var(--text-main)]">
            {machines.length === 0
              ? 'No Onboard Machinery Registered Yet'
              : 'No Machinery or Spare Parts Match Your Filters'}
          </div>
          <p className="mt-1">
            {machines.length === 0
              ? 'Click "Register Machine" to create your vessel machinery index and attach spare parts.'
              : 'Try adjusting your search query or stock filter.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {indexedMachines.map(({ machine, allPartsCount, shortageCount, parts }) => {
            const isCollapsed = !!collapsedMachines[machine.id] && !searchTerm.trim();

            return (
              <div
                key={machine.id}
                className="mozuk-glass-card rounded-2xl overflow-hidden border border-[var(--color-glass-border)] shadow-md"
              >
                {/* Machine Index Header */}
                <div className="px-4 py-3.5 bg-[var(--color-bg-alt)] border-b border-[var(--color-glass-border)] flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div
                    onClick={() => toggleMachineCollapse(machine.id)}
                    className="flex items-start sm:items-center gap-3 cursor-pointer min-w-0 flex-1"
                  >
                    <button
                      type="button"
                      className="p-1 rounded-lg bg-[var(--color-bg)] border border-[var(--color-glass-border)] text-[var(--text-main)] hover:text-[#28ada4] shrink-0 mt-0.5 sm:mt-0 cursor-pointer"
                      title={isCollapsed ? 'Expand spare parts' : 'Collapse spare parts'}
                    >
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#28ada4]" />
                      )}
                    </button>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-[#28ada4]/15 text-[#28ada4] border border-[#28ada4]/35 font-mono font-black text-[10.5px] uppercase shrink-0">
                          {machine.code}
                        </span>
                        <h4 className="font-['Montserrat',sans-serif] font-extrabold text-sm text-[var(--text-main)] truncate">
                          {machine.name}
                        </h4>
                        <span className="px-2 py-0.5 rounded-full bg-[var(--color-surface)] text-[var(--text-muted)] border border-[var(--color-glass-border)] text-[10px] font-bold">
                          {machine.category}
                        </span>
                        {shortageCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-[#7b0b76]/15 text-[#7b0b76] border border-[#7b0b76]/35 text-[10px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap">
                            <AlertTriangle className="w-3 h-3" /> {shortageCount} Shortage{shortageCount > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[var(--text-muted)] mt-1">
                        <span>
                          Maker: <strong className="text-[var(--text-main)]">{machine.manufacturer}</strong> ({machine.model})
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#28ada4]" /> {machine.location}
                        </span>
                        {machine.runningHours !== undefined && (
                          <span className="font-mono">
                            Running: <strong className="text-[var(--text-main)]">{machine.runningHours.toLocaleString()}h</strong>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Machine Quick Actions */}
                  <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                    <span className="px-2.5 py-1 rounded-lg bg-[var(--color-bg)] border border-[var(--color-glass-border)] font-mono text-[11px] font-bold text-[var(--text-main)] whitespace-nowrap">
                      {allPartsCount} {allPartsCount === 1 ? 'Part' : 'Parts'}
                    </span>
                    <button
                      type="button"
                      onClick={() => openAddPartModalForMachine(machine.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#28ada4]/12 hover:bg-[#28ada4]/22 text-[#28ada4] border border-[#28ada4]/35 font-bold text-[11px] flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Part
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMachine(machine.id)}
                      className="p-1.5 rounded-lg bg-[#991b1b]/15 hover:bg-[#991b1b]/25 text-[#991b1b] dark:text-[#e05252] border border-[#991b1b]/30 transition cursor-pointer"
                      title={`Remove ${machine.name} and its indexed spare parts`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Indexed Spare Parts Table for this Machine */}
                {!isCollapsed && (
                  <div className="w-full overflow-x-auto">
                    <table className="w-full min-w-[780px] text-left text-xs">
                      <thead className="bg-[var(--color-surface)]/80 text-[var(--text-muted)] text-[10px] uppercase border-b border-[var(--color-glass-border)] font-extrabold tracking-wider">
                        <tr>
                          <th className="py-2 px-4 w-[31%]">Spare Part &amp; OEM Part No.</th>
                          <th className="py-2 px-3 w-[19%]">Storage Location</th>
                          <th className="py-2 px-3 w-[17%] text-center">Onboard ROB / Min</th>
                          <th className="py-2 px-3 w-[14%] text-center">Status</th>
                          <th className="py-2 px-4 w-[19%] text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-glass-border)]">
                        {parts.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-6 text-center text-[var(--text-muted)] text-xs">
                              No spare parts indexed under {machine.code} yet. Click <strong>"+ Add Part"</strong> to register spares for this machine.
                            </td>
                          </tr>
                        ) : (
                          parts.map((part) => {
                            const status = getPartStatus(part);
                            return (
                              <tr
                                key={part.id}
                                className="hover:bg-[var(--color-glass-border)]/40 transition"
                              >
                                <td className="py-2.5 px-4 align-middle">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-extrabold text-[var(--text-main)] text-xs">
                                      {part.partName}
                                    </span>
                                    {part.critical && (
                                      <span className="px-1.5 py-0.5 rounded bg-[#7b0b76]/12 text-[#7b0b76] border border-[#7b0b76]/30 text-[9px] font-black uppercase">
                                        ISM Critical
                                      </span>
                                    )}
                                  </div>
                                  <div className="font-mono text-[10.5px] text-[#28ada4] font-semibold mt-0.5">
                                    PN: {part.partNumber} <span className="text-[var(--text-muted)] font-sans">• {part.maker}</span>
                                  </div>
                                  {part.remarks && (
                                    <div className="text-[10px] text-[var(--text-muted)] italic mt-0.5">
                                      {part.remarks}
                                    </div>
                                  )}
                                </td>

                                <td className="py-2.5 px-3 align-middle text-[11px] text-[var(--text-main)] font-medium">
                                  <div className="flex items-center gap-1">
                                    <MapPin className="w-3 h-3 text-[#28ada4] shrink-0" />
                                    <span>{part.storageLocation}</span>
                                  </div>
                                  {part.lastUpdated && (
                                    <div className="text-[10px] text-[var(--text-muted)] font-mono mt-0.5">
                                      Updated: {part.lastUpdated}
                                    </div>
                                  )}
                                </td>

                                <td className="py-2.5 px-3 align-middle text-center">
                                  <div className="inline-flex items-center gap-1.5 bg-[var(--color-bg-alt)] border border-[var(--color-glass-border)] rounded-xl px-1.5 py-1">
                                    <button
                                      type="button"
                                      onClick={() => handleAdjustStock(part.id, -1)}
                                      disabled={part.quantityOnBoard <= 0}
                                      className="p-1 rounded-lg hover:bg-[var(--color-glass-border)] text-[var(--text-main)] disabled:opacity-30 cursor-pointer"
                                      title="Consume 1 unit"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <div className="px-1.5 font-mono text-xs font-extrabold text-[var(--text-main)] whitespace-nowrap">
                                      <span
                                        className={
                                          status === 'out_of_stock'
                                            ? 'text-[#ef4444]'
                                            : status === 'low_stock'
                                            ? 'text-[#7b0b76]'
                                            : 'text-[#28ada4]'
                                        }
                                      >
                                        {part.quantityOnBoard}
                                      </span>
                                      <span className="text-[var(--text-muted)] font-normal text-[10.5px]">
                                        {' '}
                                        / {part.minRequiredQty} {part.unit}
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => handleAdjustStock(part.id, 1)}
                                      className="p-1 rounded-lg hover:bg-[var(--color-glass-border)] text-[var(--text-main)] cursor-pointer"
                                      title="Restock 1 unit"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                </td>

                                <td className="py-2.5 px-3 align-middle text-center whitespace-nowrap">
                                  {status === 'in_stock' && (
                                    <span className="px-2 py-0.5 rounded-full bg-[#28ada4]/15 text-[#28ada4] border border-[#28ada4]/30 font-extrabold text-[10px] inline-flex items-center gap-1">
                                      <CheckCircle2 className="w-3 h-3" /> IN STOCK
                                    </span>
                                  )}
                                  {status === 'low_stock' && (
                                    <span className="px-2 py-0.5 rounded-full bg-[#7b0b76]/15 text-[#7b0b76] border border-[#7b0b76]/35 font-extrabold text-[10px] inline-flex items-center gap-1">
                                      <AlertTriangle className="w-3 h-3" /> LOW STOCK
                                    </span>
                                  )}
                                  {status === 'out_of_stock' && (
                                    <span className="px-2 py-0.5 rounded-full bg-[#991b1b]/15 text-[#991b1b] dark:text-[#e05252] border border-[#991b1b]/35 font-extrabold text-[10px] inline-flex items-center gap-1">
                                      <AlertTriangle className="w-3 h-3" /> OUT OF STOCK
                                    </span>
                                  )}
                                </td>

                                <td className="py-2.5 px-4 align-middle text-right whitespace-nowrap">
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    {onQuickRequisition && (
                                      <button
                                        type="button"
                                        onClick={() => onQuickRequisition(part, machine)}
                                        className={`px-2.5 py-1 rounded-lg font-bold text-[10.5px] inline-flex items-center gap-1 transition cursor-pointer ${
                                          status !== 'in_stock'
                                            ? 'btn-mozuk-purple shadow-xs'
                                            : 'bg-[#28ada4]/10 hover:bg-[#28ada4]/20 text-[#28ada4] border border-[#28ada4]/30'
                                        }`}
                                        title={`Create procurement requisition for ${part.partName}`}
                                      >
                                        <ShoppingCart className="w-3 h-3" /> Order
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleDeletePart(part.id)}
                                      className="p-1 rounded-lg bg-[#991b1b]/15 hover:bg-[#991b1b]/25 text-[#991b1b] dark:text-[#e05252] border border-[#991b1b]/30 cursor-pointer"
                                      title="Delete spare part"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ===================================================================== */}
      {/* PORTAL MODALS: REGISTER MACHINE & ADD SPARE PART                      */}
      {/* ===================================================================== */}
      {typeof document !== 'undefined' &&
        createPortal(
          <>
            {/* MODAL A: REGISTER ONBOARD MACHINE */}
            <AnimatePresence>
              {isAddMachineModalOpen && (
                <div className="fixed inset-0 z-[999] flex items-center justify-center p-4">
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
                    onClick={() => setIsAddMachineModalOpen(false)}
                  />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 15 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 15 }}
                    className="relative z-10 bg-[var(--color-bg-alt)] border border-[var(--color-glass-border-hover)] rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl"
                  >
                    <div className="px-6 py-4 border-b border-[var(--color-glass-border)] flex items-center justify-between bg-[var(--color-surface)]">
                      <h3 className="font-['Montserrat',sans-serif] font-extrabold text-[var(--text-main)] text-base flex items-center gap-2">
                        <Cog className="w-5 h-5 text-[#28ada4]" /> Register Onboard Machine — {ship.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setIsAddMachineModalOpen(false)}
                        className="text-[var(--text-muted)] hover:text-[var(--text-main)] p-1 cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <form onSubmit={handleAddMachine} className="p-6 space-y-4 text-xs">
                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="block font-bold text-[var(--text-main)] mb-1">Machine Code *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. ME-01"
                            value={machCode}
                            onChange={(e) => setMachCode(e.target.value)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="block font-bold text-[var(--text-main)] mb-1">Machine / Equipment Name *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Auxiliary Boiler #1"
                            value={machName}
                            onChange={(e) => setMachName(e.target.value)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs text-[var(--text-main)]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-[var(--text-main)] mb-1">System Category *</label>
                          <select
                            value={machCategory}
                            onChange={(e) => setMachCategory(e.target.value as MachinerySystemCategory)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs font-bold text-[var(--text-main)] cursor-pointer"
                          >
                            {MACHINERY_CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block font-bold text-[var(--text-main)] mb-1">Manufacturer / Maker *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Alfa Laval / MAN"
                            value={machManufacturer}
                            onChange={(e) => setMachManufacturer(e.target.value)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs text-[var(--text-main)]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-[var(--text-main)] mb-1">Model / Type *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Aalborg OL 2500"
                            value={machModel}
                            onChange={(e) => setMachModel(e.target.value)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs text-[var(--text-main)]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-[var(--text-main)] mb-1">Serial Number</label>
                          <input
                            type="text"
                            placeholder="Optional"
                            value={machSerial}
                            onChange={(e) => setMachSerial(e.target.value)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-[var(--text-main)] mb-1">Location On Board *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Engine Room — Upper Flat"
                            value={machLocation}
                            onChange={(e) => setMachLocation(e.target.value)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs text-[var(--text-main)]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-[var(--text-main)] mb-1">Running Hours</label>
                          <input
                            type="number"
                            min="0"
                            placeholder="e.g. 12500"
                            value={machHours}
                            onChange={(e) => setMachHours(e.target.value)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                          />
                        </div>
                      </div>

                      <div className="pt-3 flex justify-end gap-2.5 border-t border-[var(--color-glass-border)]">
                        <button
                          type="button"
                          onClick={() => setIsAddMachineModalOpen(false)}
                          className="px-4 py-2 rounded-full btn-mozuk-secondary font-bold text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2 rounded-full btn-mozuk-primary font-bold text-xs cursor-pointer"
                        >
                          Register Machine
                        </button>
                      </div>
                    </form>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>

            {/* MODAL B: ADD SPARE PART INDEXED TO MACHINE */}
            <AnimatePresence>
              {isAddPartModalOpen && (
                <div className="fixed inset-0 z-[999] flex items-center justify-center p-4">
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
                    onClick={() => setIsAddPartModalOpen(false)}
                  />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 15 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 15 }}
                    className="relative z-10 bg-[var(--color-bg-alt)] border border-[var(--color-glass-border-hover)] rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl"
                  >
                    <div className="px-6 py-4 border-b border-[var(--color-glass-border)] flex items-center justify-between bg-[var(--color-surface)]">
                      <h3 className="font-['Montserrat',sans-serif] font-extrabold text-[var(--text-main)] text-base flex items-center gap-2">
                        <Package className="w-5 h-5 text-[#28ada4]" /> Add Spare Part to Machine Index
                      </h3>
                      <button
                        type="button"
                        onClick={() => setIsAddPartModalOpen(false)}
                        className="text-[var(--text-muted)] hover:text-[var(--text-main)] p-1 cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <form onSubmit={handleAddSparePart} className="p-6 space-y-4 text-xs">
                      <div>
                        <label className="block font-bold text-[var(--text-main)] mb-1">
                          Indexed Onboard Machine *
                        </label>
                        <select
                          value={partMachineId}
                          onChange={(e) => {
                            const id = e.target.value;
                            setPartMachineId(id);
                            const m = machines.find((x) => x.id === id);
                            if (m && !partMaker) setPartMaker(m.manufacturer);
                          }}
                          required
                          className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs font-bold text-[var(--text-main)] cursor-pointer"
                        >
                          {machines.map((m) => (
                            <option key={m.id} value={m.id}>
                              [{m.code}] {m.name} — {m.model}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block font-bold text-[var(--text-main)] mb-1">Spare Part Name *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Exhaust Valve Spindle & Seat Kit"
                          value={partName}
                          onChange={(e) => setPartName(e.target.value)}
                          className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs text-[var(--text-main)]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-[var(--text-main)] mb-1">OEM Part Number *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. MAN-6S50-EV440"
                            value={partNumber}
                            onChange={(e) => setPartNumber(e.target.value)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-[var(--text-main)] mb-1">OEM Maker</label>
                          <input
                            type="text"
                            placeholder="e.g. MAN Energy Solutions"
                            value={partMaker}
                            onChange={(e) => setPartMaker(e.target.value)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs text-[var(--text-main)]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="block font-bold text-[var(--text-main)] mb-1">Qty On Board *</label>
                          <input
                            type="number"
                            min="0"
                            required
                            value={partQty}
                            onChange={(e) => setPartQty(e.target.value)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-[var(--text-main)] mb-1">Min Required ROB *</label>
                          <input
                            type="number"
                            min="0"
                            required
                            value={partMinQty}
                            onChange={(e) => setPartMinQty(e.target.value)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 font-mono text-xs text-[var(--text-main)]"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-[var(--text-main)] mb-1">Unit</label>
                          <input
                            type="text"
                            placeholder="pcs / sets / kits"
                            value={partUnit}
                            onChange={(e) => setPartUnit(e.target.value)}
                            className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs text-[var(--text-main)]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block font-bold text-[var(--text-main)] mb-1">Storage Locker / Location *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. ER Heavy Store — Rack A-01"
                          value={partStorage}
                          onChange={(e) => setPartStorage(e.target.value)}
                          className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs text-[var(--text-main)]"
                        />
                      </div>

                      <label className="flex items-center gap-2 cursor-pointer select-none p-2.5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-glass-border)]">
                        <input
                          type="checkbox"
                          checked={partCritical}
                          onChange={(e) => setPartCritical(e.target.checked)}
                          className="accent-[#7b0b76] w-4 h-4"
                        />
                        <span className="font-bold text-[var(--text-main)]">
                          Flag as ISM Critical Spare Part
                        </span>
                      </label>

                      <div>
                        <label className="block font-bold text-[var(--text-main)] mb-1">Remarks</label>
                        <input
                          type="text"
                          placeholder="Optional storage or maintenance notes"
                          value={partRemarks}
                          onChange={(e) => setPartRemarks(e.target.value)}
                          className="w-full bg-[var(--color-bg)] border border-[var(--color-glass-border)] rounded-xl px-3 py-2 text-xs text-[var(--text-main)]"
                        />
                      </div>

                      <div className="pt-3 flex justify-end gap-2.5 border-t border-[var(--color-glass-border)]">
                        <button
                          type="button"
                          onClick={() => setIsAddPartModalOpen(false)}
                          className="px-4 py-2 rounded-full btn-mozuk-secondary font-bold text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2 rounded-full btn-mozuk-primary font-bold text-xs cursor-pointer"
                        >
                          Save Spare Part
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
