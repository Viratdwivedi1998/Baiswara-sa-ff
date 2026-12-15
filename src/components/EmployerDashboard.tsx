import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  CloudOff,
  Download,
  FileSpreadsheet,
  Flag,
  HelpCircle,
  MapPin,
  Search,
  Settings2,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAgency } from '../context/AgencyContext';
import { EmployerTab, PhotoProofRecord, SaleStage, TaClaim } from '../types';
import {
  formatDurationMinutes,
  formatInr,
  formatInrExact,
  formatTimeShort,
  getOffsetDateKey,
  getTodayDateKey,
} from '../data/demoData';
import { translateEnum } from '../i18n/translations';
import {
  buildAdminCsvContent,
  filterReportDataset,
  triggerCsvDownload,
} from '../utils/exportReport';
import { extractSolarLeadMeta, translateSolarSpec } from '../utils/solarLeadMeta';
import { SolarRouteMap } from './SolarRouteMap';

const PIPELINE_STAGES: SaleStage[] = ['Inquiry', 'Site Survey', 'Quote Sent', 'Order Booked'];

type StaffQuickFilter = 'all' | 'on_field' | 'at_home' | 'pending_ta';

export const EmployerDashboard: React.FC = () => {
  const {
    officers,
    attendanceLogs,
    taClaims,
    salesRecords,
    auditLogs,
    photoProofs,
    pendingSyncRecordIds,
    config,
    reviewAttendance,
    reviewTaClaim,
    updateAgencyRates,
    toggleVerifySale,
    addFieldOfficer,
    updateOfficerTargets,
    busyAction,
    showToast,
    lang,
    t,
  } = useAgency();

  const [tab, setTab] = useState<EmployerTab>('overview');
  const [inspectOfficerId, setInspectOfficerId] = useState<string>('ALL');
  const [quickFilter, setQuickFilter] = useState<StaffQuickFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [photoModalState, setPhotoModalState] = useState<{
    activePhoto: PhotoProofRecord;
    officerPhotos: PhotoProofRecord[];
    linkedTa: TaClaim | null;
    eligibleTa: boolean;
  } | null>(null);

  // Export to CSV / Excel Panel State
  const [showExportPanel, setShowExportPanel] = useState(false);
  const [exportEmployeeId, setExportEmployeeId] = useState<string>('ALL');
  const [exportStartDate, setExportStartDate] = useState<string>(() => getOffsetDateKey(30));
  const [exportEndDate, setExportEndDate] = useState<string>(() => getTodayDateKey());

  // Add Officer Form State
  const [showAddOfficer, setShowAddOfficer] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newRole, setNewRole] = useState('Territory Sales Officer');
  const [newTerritory, setNewTerritory] = useState('Raebareli & Unnao');
  const [newPhone, setNewPhone] = useState('+91 98390 ');
  const [newKwTarget, setNewKwTarget] = useState('55');
  const [newRevTarget, setNewRevTarget] = useState('2100000');

  // TA Rate editor
  const [rateInput, setRateInput] = useState(String(config.taRatePerKm));
  const [daInput, setDaInput] = useState(String(config.dailyAllowanceDefault));

  useEffect(() => {
    setRateInput(String(config.taRatePerKm));
    setDaInput(String(config.dailyAllowanceDefault));
  }, [config.taRatePerKm, config.dailyAllowanceDefault]);

  // Inline Target Editing
  const [editingTargetId, setEditingTargetId] = useState<string | null>(null);
  const [editKwVal, setEditKwVal] = useState('');
  const [editRevVal, setEditRevVal] = useState('');

  // Inline note for attendance/TA queries
  const [remarkDrafts, setRemarkDrafts] = useState<Record<string, string>>({});

  const todayKey = getTodayDateKey();
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const exportPreview = useMemo(
    () =>
      filterReportDataset({
        officers,
        attendanceLogs,
        taClaims,
        salesRecords,
        selectedEmployeeId: exportEmployeeId,
        startDate: exportStartDate,
        endDate: exportEndDate,
      }),
    [officers, attendanceLogs, taClaims, salesRecords, exportEmployeeId, exportStartDate, exportEndDate]
  );

  const handleToggleExportPanel = () => {
    setShowExportPanel((prev) => {
      const opening = !prev;
      if (opening) {
        setExportEmployeeId(inspectOfficerId);
        setShowAddOfficer(false);
      }
      return opening;
    });
  };

  const handleDownloadCsvReport = () => {
    const { csvText, filename, summary } = buildAdminCsvContent({
      officers,
      attendanceLogs,
      taClaims,
      salesRecords,
      selectedEmployeeId: exportEmployeeId,
      startDate: exportStartDate,
      endDate: exportEndDate,
    });
    triggerCsvDownload(csvText, filename);
    showToast(
      lang === 'hi'
        ? `CSV / Excel रिपोर्ट डाउनलोड हुई: ${summary.employeeLabel} (${summary.attendanceLogs.length} उपस्थिति, ${summary.salesRecords.length} सोलर लीड्स)`
        : `Exported CSV / Excel report for ${summary.employeeLabel} (${summary.attendanceLogs.length} attendance, ${summary.totalDistanceKm.toFixed(1)} km GPS, ${summary.salesRecords.length} solar leads)!`,
      'success'
    );
  };

  // Unified Live Employee Tracking Table rows
  const liveEmployeeRows = useMemo(() => {
    return officers.map((off) => {
      const todayAtt =
        attendanceLogs.find((l) => l.officerId === off.id && l.dateKey === todayKey) ??
        attendanceLogs.find((l) => l.officerId === off.id) ??
        null;
      const latestTa =
        taClaims.find((c) => c.officerId === off.id && c.dateKey === todayKey) ??
        taClaims.find((c) => c.officerId === off.id) ??
        null;
      const officerSales = salesRecords.filter((s) => s.officerId === off.id);
      const distanceKm = latestTa?.distanceKm ?? 0;
      const hasVerifiedVisit =
        (latestTa?.stopsCount ?? 0) > 1 ||
        officerSales.some((s) => s.dateKey === todayKey);

      let fieldState: 'In Field' | 'At Home' | 'Punched Out';
      if (off.activeStatus === 'Checked Out' || off.activeStatus === 'Offline') {
        fieldState = 'Punched Out';
      } else if (distanceKm < 2 && !hasVerifiedVisit) {
        fieldState = 'At Home';
      } else {
        fieldState = 'In Field';
      }

      const eligible = distanceKm >= 2 && hasVerifiedVisit;
      const calculatedTa = eligible ? latestTa?.totalTaAmount ?? 0 : 0;
      const hasPendingTaApproval = Boolean(latestTa && latestTa.status === 'Pending' && eligible);
      const clientNamesText = officerSales.map((s) => s.customerName.toLowerCase()).join(' ');
      const officerPhotos = photoProofs.filter((p) => p.officerId === off.id);

      return {
        officer: off,
        punchInIso: todayAtt?.checkInIso ?? '',
        fieldState,
        distanceKm,
        calculatedTa,
        eligible,
        latestTa,
        hasPendingTaApproval,
        clientNamesText,
        officerPhotos,
      };
    });
  }, [officers, attendanceLogs, taClaims, salesRecords, photoProofs, todayKey]);

  // Quick Filter Counts
  const quickFilterCounts = useMemo(
    () => ({
      all: liveEmployeeRows.length,
      on_field: liveEmployeeRows.filter((r) => r.fieldState === 'In Field').length,
      at_home: liveEmployeeRows.filter((r) => r.fieldState === 'At Home' || !r.eligible).length,
      pending_ta: liveEmployeeRows.filter((r) => r.hasPendingTaApproval).length,
    }),
    [liveEmployeeRows]
  );

  // Filtered Live Employee Tracking Rows (Quick Filter + Dropdown + Instant Search)
  const visibleLiveRows = useMemo(() => {
    return liveEmployeeRows.filter((row) => {
      if (inspectOfficerId !== 'ALL' && row.officer.id !== inspectOfficerId) return false;
      if (quickFilter === 'on_field' && row.fieldState !== 'In Field') return false;
      if (quickFilter === 'at_home' && row.fieldState !== 'At Home' && row.eligible) return false;
      if (quickFilter === 'pending_ta' && !row.hasPendingTaApproval) return false;
      if (normalizedQuery) {
        const matchesOfficer =
          row.officer.name.toLowerCase().includes(normalizedQuery) ||
          row.officer.employeeCode.toLowerCase().includes(normalizedQuery) ||
          row.officer.territory.toLowerCase().includes(normalizedQuery) ||
          row.officer.lastLocationName.toLowerCase().includes(normalizedQuery) ||
          row.clientNamesText.includes(normalizedQuery);
        if (!matchesOfficer) return false;
      }
      return true;
    });
  }, [liveEmployeeRows, inspectOfficerId, quickFilter, normalizedQuery]);

  const filteredAttendance = useMemo(() => {
    return attendanceLogs.filter((l) => {
      if (inspectOfficerId !== 'ALL' && l.officerId !== inspectOfficerId) return false;
      if (normalizedQuery) {
        return (
          l.officerName.toLowerCase().includes(normalizedQuery) ||
          l.locationNote.toLowerCase().includes(normalizedQuery) ||
          l.shiftType.toLowerCase().includes(normalizedQuery)
        );
      }
      return true;
    });
  }, [attendanceLogs, inspectOfficerId, normalizedQuery]);

  const filteredTa = useMemo(() => {
    return taClaims.filter((c) => {
      if (inspectOfficerId !== 'ALL' && c.officerId !== inspectOfficerId) return false;
      if (quickFilter === 'pending_ta' && c.status !== 'Pending') return false;
      if (normalizedQuery) {
        return (
          c.officerName.toLowerCase().includes(normalizedQuery) ||
          c.routeTitle.toLowerCase().includes(normalizedQuery) ||
          c.waypointsSummary.toLowerCase().includes(normalizedQuery)
        );
      }
      return true;
    });
  }, [taClaims, inspectOfficerId, quickFilter, normalizedQuery]);

  const filteredSales = useMemo(() => {
    return salesRecords.filter((s) => {
      if (inspectOfficerId !== 'ALL' && s.officerId !== inspectOfficerId) return false;
      if (normalizedQuery) {
        return (
          s.customerName.toLowerCase().includes(normalizedQuery) ||
          s.officerName.toLowerCase().includes(normalizedQuery) ||
          s.location.toLowerCase().includes(normalizedQuery) ||
          s.productType.toLowerCase().includes(normalizedQuery)
        );
      }
      return true;
    });
  }, [salesRecords, inspectOfficerId, normalizedQuery]);

  const filteredAuditLogs = useMemo(() => {
    if (!normalizedQuery) return auditLogs;
    return auditLogs.filter(
      (entry) =>
        entry.actorName.toLowerCase().includes(normalizedQuery) ||
        entry.actionSummary.toLowerCase().includes(normalizedQuery) ||
        entry.module.toLowerCase().includes(normalizedQuery)
    );
  }, [auditLogs, normalizedQuery]);

  // Top 4 Required Admin KPIs
  const activeFieldStaffToday = quickFilterCounts.on_field;
  const totalDistanceTraveledKm = taClaims.reduce((acc, c) => acc + c.distanceKm, 0);
  const totalApprovedTaInr = taClaims
    .filter((c) => c.status === 'Approved' || c.status === 'Reimbursed')
    .reduce((acc, c) => acc + c.totalTaAmount, 0);
  const totalSolarCapacitySoldKw = salesRecords
    .filter((s) => s.stage === 'Order Booked')
    .reduce((acc, s) => acc + s.capacityKw, 0);
  const totalBookedRev = salesRecords
    .filter((s) => s.stage === 'Order Booked')
    .reduce((acc, s) => acc + s.amountInr, 0);

  const pendingAttendanceCount = attendanceLogs.filter((l) => l.approvalStatus === 'Pending').length;
  const pendingTaCount = taClaims.filter((c) => c.status === 'Pending').length;

  // Sales Pipeline by Stage Breakdown
  const pipelineStageSummary = useMemo(() => {
    const totalCount = Math.max(1, salesRecords.length);
    return PIPELINE_STAGES.map((st) => {
      const deals = salesRecords.filter((s) => s.stage === st);
      const kw = deals.reduce((acc, d) => acc + d.capacityKw, 0);
      const value = deals.reduce((acc, d) => acc + d.amountInr, 0);
      const pct = Math.round((deals.length / totalCount) * 100);
      return { stage: st, count: deals.length, kw, value, pct };
    });
  }, [salesRecords]);

  // Individual Employee Leaderboard Breakdown
  const leaderboard = useMemo(() => {
    return officers
      .filter((off) => {
        if (!normalizedQuery) return true;
        return (
          off.name.toLowerCase().includes(normalizedQuery) ||
          off.employeeCode.toLowerCase().includes(normalizedQuery) ||
          off.territory.toLowerCase().includes(normalizedQuery)
        );
      })
      .map((off) => {
        const deals = salesRecords.filter((s) => s.officerId === off.id);
        const booked = deals.filter((d) => d.stage === 'Order Booked');
        const bookedKw = booked.reduce((sum, d) => sum + d.capacityKw, 0);
        const bookedRev = booked.reduce((sum, d) => sum + d.amountInr, 0);
        const conv = deals.length > 0 ? Math.round((booked.length / deals.length) * 100) : 0;
        const pctTarget = Math.round((bookedKw / Math.max(1, off.monthlyKwTarget)) * 100);
        const officerKm = taClaims
          .filter((c) => c.officerId === off.id)
          .reduce((sum, c) => sum + c.distanceKm, 0);
        return {
          officer: off,
          totalDeals: deals.length,
          bookedCount: booked.length,
          bookedKw,
          bookedRev,
          conv,
          pctTarget,
          officerKm,
        };
      })
      .sort((a, b) => b.bookedKw - a.bookedKw);
  }, [officers, salesRecords, taClaims, normalizedQuery]);

  const clearAllAdminFilters = () => {
    setQuickFilter('all');
    setInspectOfficerId('ALL');
    setSearchQuery('');
  };

  const hasAnyFilterActive =
    quickFilter !== 'all' || inspectOfficerId !== 'ALL' || normalizedQuery !== '';

  const handleAddOfficerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      showToast(
        lang === 'hi' ? 'फील्ड कर्मचारी का पूरा नाम दर्ज करें।' : 'Enter field employee full name.',
        'error'
      );
      return;
    }
    await addFieldOfficer({
      name: newName.trim(),
      employeeCode: newCode.trim() || `BSA-FO-${officers.length + 101}`,
      roleTitle: newRole.trim() || 'Field Sales Executive',
      territory: newTerritory.trim() || 'Raebareli Zone',
      phone: newPhone.trim() || '+91 98390 00000',
      monthlyKwTarget: parseFloat(newKwTarget) || 55,
      monthlyRevenueTarget: parseFloat(newRevTarget) || 2000000,
    });
    setNewName('');
    setNewCode('');
    setShowAddOfficer(false);
  };

  const handleSaveRates = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateAgencyRates(
      parseFloat(rateInput) || config.taRatePerKm,
      parseFloat(daInput) || config.dailyAllowanceDefault
    );
  };

  return (
    <div className="space-y-6">
      {/* Command Header + Instant Search + Employee Filter + Add Employee */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
            {lang === 'hi' ? 'एडमिन और सेल्स कमांड डैशबोर्ड' : 'Admin & Sales Command Dashboard'}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Baiswara S.A. FF · {t.empSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Instant Search by Employee or Client Name */}
          <div className="relative flex-1 sm:flex-none min-w-[220px] sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'hi'
                  ? 'कर्मचारी या क्लाइंट खोजें...'
                  : 'Search employee or client...'
              }
              aria-label={
                lang === 'hi'
                  ? 'कर्मचारी या क्लाइंट खोजें'
                  : 'Search employee or client name'
              }
              className="w-full min-h-[44px] pl-10 pr-9 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            aria-label={t.allFieldOfficers(officers.length)}
            value={inspectOfficerId}
            onChange={(e) => setInspectOfficerId(e.target.value)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            <option value="ALL">{t.allFieldOfficers(officers.length)}</option>
            {officers.map((o) => (
              <option key={o.id} value={o.id}>
                {t.inspectPrefix} {o.name} ({o.employeeCode})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleToggleExportPanel}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              showExportPanel
                ? 'bg-emerald-700 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{lang === 'hi' ? 'CSV / Excel रिपोर्ट' : 'Export to CSV / Excel'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowAddOfficer((v) => !v);
              setShowExportPanel(false);
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{t.addFieldOfficerBtn}</span>
          </button>
        </div>
      </div>

      {/* One-Click Filtered CSV / Excel Report Export Panel */}
      {showExportPanel && (
        <div className="animate-confirm-in bg-white border border-emerald-300 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-extrabold text-slate-900">
                  {lang === 'hi'
                    ? 'CSV / Excel प्रबंधन रिपोर्ट एक्सपोर्ट'
                    : 'Export Management Report (CSV / Excel)'}
                </h3>
                <p className="text-xs text-slate-500">
                  {lang === 'hi'
                    ? 'दैनिक उपस्थिति, कुल GPS दूरी, स्वीकृत यात्रा भत्ता (₹), और लॉग किए गए सोलर लीड्स शामिल हैं।'
                    : 'Includes daily attendance, total GPS distance traveled, approved TA (₹), and logged solar sales leads.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowExportPanel(false)}
              aria-label="Close export panel"
              className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
            <div className="md:col-span-4">
              <label
                htmlFor="export-emp-filter"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                {lang === 'hi' ? 'कर्मचारी का नाम चुनें' : 'Filter by Employee Name'}
              </label>
              <select
                id="export-emp-filter"
                value={exportEmployeeId}
                onChange={(e) => setExportEmployeeId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="ALL">
                  {lang === 'hi'
                    ? `सभी कर्मचारी (${officers.length})`
                    : `All Employees (${officers.length})`}
                </option>
                {officers.map((off) => (
                  <option key={off.id} value={off.id}>
                    {off.name} ({off.employeeCode})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="export-start-date"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                {lang === 'hi' ? 'प्रारंभ तिथि (Start Date)' : 'Start Date'}
              </label>
              <input
                id="export-start-date"
                type="date"
                value={exportStartDate}
                onChange={(e) => setExportStartDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono-tabular text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="export-end-date"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                {lang === 'hi' ? 'अंतिम तिथि (End Date)' : 'End Date'}
              </label>
              <input
                id="export-end-date"
                type="date"
                value={exportEndDate}
                onChange={(e) => setExportEndDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono-tabular text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="md:col-span-2">
              <button
                type="button"
                onClick={handleDownloadCsvReport}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-display font-extrabold text-sm inline-flex items-center justify-center gap-1.5 transition-transform cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>{lang === 'hi' ? 'डाउनलोड' : 'Download'}</span>
              </button>
            </div>
          </div>

          {/* Quick Date Range Presets + Live Filtered Report Preview Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                {
                  id: 'today',
                  label: lang === 'hi' ? 'आज' : 'Today',
                  start: todayKey,
                  end: todayKey,
                },
                {
                  id: '7d',
                  label: lang === 'hi' ? 'पिछले 7 दिन' : 'Last 7 Days',
                  start: getOffsetDateKey(7),
                  end: todayKey,
                },
                {
                  id: '30d',
                  label: lang === 'hi' ? 'पिछले 30 दिन' : 'Last 30 Days',
                  start: getOffsetDateKey(30),
                  end: todayKey,
                },
                {
                  id: 'all',
                  label: lang === 'hi' ? 'सभी तिथियाँ' : 'All Dates',
                  start: '',
                  end: '',
                },
              ].map((preset) => {
                const active = exportStartDate === preset.start && exportEndDate === preset.end;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setExportStartDate(preset.start);
                      setExportEndDate(preset.end);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-amber-400 border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-tabular font-semibold text-slate-700">
              <span>
                {exportPreview.attendanceLogs.length} {lang === 'hi' ? 'उपस्थिति' : 'attendance'}
              </span>
              <span className="text-slate-300">·</span>
              <span>{exportPreview.totalDistanceKm.toFixed(1)} km GPS</span>
              <span className="text-slate-300">·</span>
              <span className="text-emerald-700">
                {formatInrExact(exportPreview.approvedTaInr)}{' '}
                {lang === 'hi' ? 'स्वीकृत TA' : 'approved TA'}
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-amber-800">
                {exportPreview.salesRecords.length} {lang === 'hi' ? 'सोलर लीड्स' : 'solar leads'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Add Officer Form Drawer */}
      {showAddOfficer && (
        <form
          onSubmit={handleAddOfficerSubmit}
          className="animate-confirm-in bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <h3 className="font-display text-base font-bold text-slate-900">
            {t.onboardOfficerTitle}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.fullNameLabel}
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Vikram Tiwari"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.empCodeLabel}
              </label>
              <input
                type="text"
                maxLength={24}
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder={`BSA-FO-${officers.length + 101}`}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 font-mono-tabular text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.roleTitleLabel}
              </label>
              <input
                type="text"
                maxLength={60}
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.territoryLabel}
              </label>
              <input
                type="text"
                maxLength={80}
                value={newTerritory}
                onChange={(e) => setNewTerritory(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.phoneLabel}
              </label>
              <input
                type="text"
                maxLength={20}
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 font-mono-tabular text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.monthlyKwTargetLabel}
              </label>
              <input
                type="number"
                min="1"
                max="10000"
                value={newKwTarget}
                onChange={(e) => setNewKwTarget(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 font-mono-tabular text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.monthlyRevTargetLabel}
              </label>
              <input
                type="number"
                min="1000"
                max="100000000"
                value={newRevTarget}
                onChange={(e) => setNewRevTarget(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 font-mono-tabular text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddOfficer(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={busyAction}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                {t.addOfficerSubmit}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* 4 REQUIRED ADMIN KPI SUMMARY CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            {lang === 'hi' ? 'आज सक्रिय फील्ड स्टाफ' : 'Active Field Staff Today'}
          </div>
          <div className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
            {activeFieldStaffToday} / {officers.length}
          </div>
          <div className="text-xs text-emerald-700 font-medium mt-1.5">
            {t.gpsTrackingLiveCount(officers.filter((o) => o.trackingActive).length)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            {lang === 'hi' ? 'कुल तय दूरी (km)' : 'Total Distance Traveled'}
          </div>
          <div className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
            {totalDistanceTraveledKm.toFixed(1)} km
          </div>
          <div className="text-xs text-slate-500 mt-1.5">
            {pendingTaCount} {lang === 'hi' ? 'लंबित TA दावे' : 'pending TA claims'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            {lang === 'hi' ? 'कुल स्वीकृत यात्रा भत्ता (₹)' : 'Total Approved TA'}
          </div>
          <div className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-amber-700 mt-1">
            {formatInrExact(totalApprovedTaInr)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 font-mono-tabular">
            ₹{config.taRatePerKm.toFixed(2)}/km · 2W policy
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            {lang === 'hi' ? 'कुल सोलर क्षमता बिकी (kW)' : 'Total Solar Capacity Sold'}
          </div>
          <div className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-emerald-700 mt-1">
            {totalSolarCapacitySoldKw.toFixed(1)} kW
          </div>
          <div className="text-xs text-slate-600 font-mono-tabular mt-1.5">
            {formatInr(totalBookedRev)} {t.bookedSuffix}
          </div>
        </div>
      </div>

      {/* Admin Sub-Navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto thin-scrollbar">
        {(
          [
            { id: 'overview', label: t.tabOverview, icon: Users },
            { id: 'attendance', label: t.tabAttendance(pendingAttendanceCount), icon: Clock },
            { id: 'gps_ta', label: t.tabGpsTa(pendingTaCount), icon: MapPin },
            { id: 'sales', label: t.tabSalesLeaderboard, icon: TrendingUp },
            { id: 'audit', label: t.tabAuditTrail(auditLogs.length), icon: FileSpreadsheet },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: LIVE OVERVIEW (One-Tap Filters + Live Employee Tracking Table + Fleet Map + Pipeline) */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* LIVE EMPLOYEE TRACKING TABLE WITH ONE-TAP QUICK FILTERS */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    {lang === 'hi'
                      ? 'लाइव कर्मचारी ट्रैकिंग और TA अनुमोदन तालिका'
                      : 'Live Employee Tracking & TA Approval Table'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {lang === 'hi'
                      ? '2 km से कम या बिना क्लाइंट विज़िट वाले कर्मचारियों का TA स्वतः ₹0 रहता है'
                      : 'Employees under 2 km or without verified client visits automatically show ₹0 TA'}
                  </p>
                </div>
                <span className="text-xs font-mono-tabular font-semibold text-slate-500">
                  {visibleLiveRows.length} / {liveEmployeeRows.length}{' '}
                  {lang === 'hi' ? 'कर्मचारी' : 'staff'}
                </span>
              </div>

              {/* One-Tap Quick Filter Strip */}
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    {
                      id: 'all',
                      label: lang === 'hi' ? 'सभी स्टाफ' : 'All Staff',
                      count: quickFilterCounts.all,
                    },
                    {
                      id: 'on_field',
                      label: lang === 'hi' ? 'फील्ड में' : 'On Field',
                      count: quickFilterCounts.on_field,
                    },
                    {
                      id: 'at_home',
                      label: lang === 'hi' ? 'घर पर / ₹0 TA' : 'At Home / ₹0 TA',
                      count: quickFilterCounts.at_home,
                    },
                    {
                      id: 'pending_ta',
                      label: lang === 'hi' ? 'लंबित TA स्वीकृति' : 'Pending TA Approval',
                      count: quickFilterCounts.pending_ta,
                    },
                  ] as const
                ).map((f) => {
                  const active = quickFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setQuickFilter(f.id)}
                      className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-2 ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span>{f.label}</span>
                      <span
                        className={`font-mono-tabular text-xs ${
                          active ? 'text-amber-400' : 'text-slate-500'
                        }`}
                      >
                        {f.count}
                      </span>
                    </button>
                  );
                })}

                {hasAnyFilterActive && (
                  <button
                    type="button"
                    onClick={clearAllAdminFilters}
                    className="min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold text-amber-800 hover:bg-amber-50 cursor-pointer whitespace-nowrap"
                  >
                    {lang === 'hi' ? 'सभी फ़िल्टर हटाएँ' : 'Reset Filters'}
                  </button>
                )}
              </div>
            </div>

            {visibleLiveRows.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                {officers.length === 0 ? (
                  <>
                    <p className="text-sm font-bold text-slate-800">
                      {lang === 'hi'
                        ? "अभी कोई फील्ड अधिकारी नहीं जोड़ा गया है — शुरू करने के लिए 'फील्ड अधिकारी जोड़ें' पर क्लिक करें।"
                        : "No field officers added yet — click 'Add Field Officer' to begin"}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddOfficer(true);
                        setShowExportPanel(false);
                      }}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4 shrink-0" />
                      <span>{t.addFieldOfficerBtn}</span>
                    </button>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-semibold text-slate-700">
                      {lang === 'hi'
                        ? 'इस फ़िल्टर या खोज से कोई कर्मचारी नहीं मिला।'
                        : 'No employees match the current filter or search.'}
                    </p>
                    {hasAnyFilterActive && (
                      <button
                        type="button"
                        onClick={clearAllAdminFilters}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                      >
                        {lang === 'hi' ? 'सभी कर्मचारी दिखाएँ' : 'Show All Staff'}
                      </button>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto thin-scrollbar">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                      <th className="py-3 px-4 whitespace-nowrap">
                        {lang === 'hi' ? 'कर्मचारी' : 'Employee'}
                      </th>
                      <th className="py-3 px-4 whitespace-nowrap">
                        {lang === 'hi' ? 'पंच-इन समय' : 'Punch-In Time'}
                      </th>
                      <th className="py-3 px-4 whitespace-nowrap">
                        {lang === 'hi' ? 'वर्तमान स्थिति' : 'Current Status'}
                      </th>
                      <th className="py-3 px-4 whitespace-nowrap">
                        {lang === 'hi' ? 'फोटो प्रूफ' : 'Photo Proof'}
                      </th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">
                        {lang === 'hi' ? 'तय दूरी' : 'Distance Covered'}
                      </th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">
                        {lang === 'hi' ? 'गणना किया TA' : 'Calculated TA'}
                      </th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">
                        {lang === 'hi' ? 'TA कार्रवाई' : 'Approve / Reject TA'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {visibleLiveRows.map((row) => {
                      const ta = row.latestTa;
                      const taStatus = ta?.status ?? 'Pending';
                      return (
                        <tr
                          key={row.officer.id}
                          className={`hover:bg-slate-50/80 transition-colors ${
                            inspectOfficerId === row.officer.id ? 'bg-amber-50/60' : ''
                          }`}
                        >
                          <td className="py-3.5 px-4">
                            <button
                              type="button"
                              onClick={() =>
                                setInspectOfficerId((cur) =>
                                  cur === row.officer.id ? 'ALL' : row.officer.id
                                )
                              }
                              className="text-left cursor-pointer"
                            >
                              <div className="font-bold text-slate-900 whitespace-nowrap">
                                {row.officer.name}
                              </div>
                              <div className="text-xs text-slate-500 whitespace-nowrap">
                                {row.officer.employeeCode} · {row.officer.lastLocationName.slice(0, 34)}
                              </div>
                            </button>
                          </td>
                          <td className="py-3.5 px-4 font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                            {formatTimeShort(row.punchInIso)}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`text-xs font-bold ${
                                row.fieldState === 'In Field'
                                  ? 'text-emerald-700'
                                  : row.fieldState === 'At Home'
                                  ? 'text-red-600'
                                  : 'text-slate-500'
                              }`}
                            >
                              {translateEnum(row.fieldState, lang)}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {row.officerPhotos.length > 0 ? (
                              <div className="flex items-center gap-1.5">
                                {row.officerPhotos.slice(0, 2).map((ph) => (
                                  <button
                                    key={ph.id}
                                    type="button"
                                    onClick={() =>
                                      setPhotoModalState({
                                        activePhoto: ph,
                                        officerPhotos: row.officerPhotos,
                                        linkedTa: ta,
                                        eligibleTa: row.eligible,
                                      })
                                    }
                                    title={`${ph.proofType} · ${formatTimeShort(ph.capturedAtIso)}`}
                                    className="group relative w-11 h-11 rounded-lg overflow-hidden border border-slate-300 hover:border-amber-500 hover:ring-2 hover:ring-amber-400/50 bg-slate-900 transition-all cursor-pointer shrink-0"
                                  >
                                    <img
                                      src={ph.dataUrl}
                                      alt={`${ph.proofType} proof for ${row.officer.name}`}
                                      className="w-full h-full object-cover"
                                    />
                                    <span className="absolute inset-x-0 bottom-0 bg-slate-950/80 text-[8px] font-bold text-amber-300 text-center leading-tight py-0.5 truncate px-0.5">
                                      {ph.proofType === 'Site Photo' ? 'Site' : ph.proofType}
                                    </span>
                                  </button>
                                ))}
                                {row.officerPhotos.length > 2 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPhotoModalState({
                                        activePhoto: row.officerPhotos[2],
                                        officerPhotos: row.officerPhotos,
                                        linkedTa: ta,
                                        eligibleTa: row.eligible,
                                      })
                                    }
                                    className="w-8 h-11 rounded-lg border border-slate-200 bg-slate-100 hover:bg-slate-200 text-[11px] font-mono-tabular font-bold text-slate-700 cursor-pointer"
                                  >
                                    +{row.officerPhotos.length - 2}
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
                                <Camera className="w-3.5 h-3.5" />
                                {lang === 'hi' ? 'कोई फोटो नहीं' : 'No Photo'}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
                            {row.distanceKm.toFixed(1)} km
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div
                              className={`font-mono-tabular font-bold ${
                                row.eligible ? 'text-slate-900' : 'text-red-600'
                              }`}
                            >
                              {formatInrExact(row.calculatedTa)}
                            </div>
                            <div className="text-[11px] font-medium text-slate-500">
                              {row.eligible
                                ? translateEnum(taStatus, lang)
                                : lang === 'hi'
                                ? 'अपात्र (< 2 km)'
                                : 'Blocked (< 2 km)'}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            {ta && ta.status !== 'Reimbursed' && row.eligible ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyAction || ta.status === 'Approved'}
                                  onClick={() =>
                                    void reviewTaClaim(
                                      ta.id,
                                      'Approved',
                                      'Approved from Live Tracking Table'
                                    )
                                  }
                                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  {t.approveBtn}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyAction || ta.status === 'Queried'}
                                  onClick={() =>
                                    void reviewTaClaim(
                                      ta.id,
                                      'Queried',
                                      'TA Rejected by Admin Manager'
                                    )
                                  }
                                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  {lang === 'hi' ? 'अस्वीकृत' : 'Reject'}
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs font-semibold text-slate-400">
                                {!row.eligible
                                  ? '₹0 Auto-Blocked'
                                  : translateEnum(taStatus, lang)}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Fleet GPS Map + Sales Pipeline Stage Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7">
              <SolarRouteMap
                mode="fleet"
                officers={officers}
                highlightedOfficerId={inspectOfficerId !== 'ALL' ? inspectOfficerId : undefined}
              />
            </div>

            {/* Sales Pipeline Breakdown + Top Performing Reps */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  {lang === 'hi' ? 'सेल्स पाइपलाइन (चरण अनुसार)' : 'Sales Pipeline by Stage'}
                </h3>
                {salesRecords.length === 0 ? (
                  <p className="text-xs text-slate-500 mt-3">
                    {lang === 'hi' ? 'अभी कोई विज़िट दर्ज नहीं है।' : 'No visits logged yet.'}
                  </p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {pipelineStageSummary.map((item) => (
                      <div key={item.stage} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800">
                            {translateEnum(item.stage, lang)} ({item.count})
                          </span>
                          <span className="font-mono-tabular text-slate-600">
                            {item.kw.toFixed(1)} kW · {formatInr(item.value)}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              item.stage === 'Order Booked'
                                ? 'bg-emerald-600'
                                : item.stage === 'Quote Sent'
                                ? 'bg-blue-600'
                                : item.stage === 'Site Survey'
                                ? 'bg-amber-500'
                                : 'bg-slate-400'
                            }`}
                            style={{ width: `${item.count > 0 ? Math.max(8, item.pct) : 0}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between mb-2.5">
                  <h4 className="font-display text-sm font-bold text-slate-900">
                    {lang === 'hi' ? 'शीर्ष प्रदर्शन करने वाले सेल्स रेप्स' : 'Top-Performing Sales Reps'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setTab('sales')}
                    className="text-xs font-semibold text-amber-700 hover:text-amber-900 cursor-pointer"
                  >
                    {t.viewAll}
                  </button>
                </div>
                {leaderboard.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    {officers.length === 0
                      ? lang === 'hi'
                        ? "अभी कोई फील्ड अधिकारी नहीं जोड़ा गया है — शुरू करने के लिए 'फील्ड अधिकारी जोड़ें' पर क्लिक करें।"
                        : "No field officers added yet — click 'Add Field Officer' to begin."
                      : lang === 'hi'
                      ? 'कोई कर्मचारी मेल नहीं खाता।'
                      : 'No matching reps found.'}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {leaderboard.slice(0, 4).map((row, idx) => (
                      <div
                        key={row.officer.id}
                        className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-b-0"
                      >
                        <span className="font-semibold text-slate-800">
                          #{idx + 1} · {row.officer.name}
                        </span>
                        <span className="font-mono-tabular font-bold text-slate-900">
                          {row.bookedKw.toFixed(1)} kW ({row.pctTarget}%)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ATTENDANCE APPROVALS */}
      {tab === 'attendance' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900">
              {t.attReviewQueueTitle}
            </h3>
            <span className="text-xs font-mono-tabular text-slate-500">
              {t.recordsCount(filteredAttendance.length)}
            </span>
          </div>

          {filteredAttendance.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              {attendanceLogs.length === 0
                ? lang === 'hi'
                  ? 'अभी कोई उपस्थिति रिकॉर्ड दर्ज नहीं है।'
                  : 'No attendance logs recorded yet.'
                : lang === 'hi'
                ? 'इस फ़िल्टर के लिए कोई उपस्थिति रिकॉर्ड नहीं मिला।'
                : 'No attendance records found for this filter.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredAttendance.map((log) => {
                const logPhotos = photoProofs.filter((p) => p.recordId === log.id);
                const isPendingSync = pendingSyncRecordIds.has(log.id);
                return (
                <div
                  key={log.id}
                  className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {logPhotos.length > 0 && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {logPhotos.slice(0, 2).map((ph) => (
                          <button
                            key={ph.id}
                            type="button"
                            onClick={() =>
                              setPhotoModalState({
                                activePhoto: ph,
                                officerPhotos: logPhotos,
                                linkedTa: null,
                                eligibleTa: false,
                              })
                            }
                            className="w-12 h-12 rounded-lg overflow-hidden border border-slate-300 hover:border-amber-500 bg-slate-900 cursor-pointer shrink-0"
                          >
                            <img
                              src={ph.dataUrl}
                              alt={`${ph.proofType} proof`}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-bold text-sm text-slate-900">{log.officerName}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-xs font-semibold text-slate-700">
                          {translateEnum(log.shiftType, lang)}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="font-mono-tabular text-xs text-slate-500">{log.dateKey}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="font-mono-tabular text-xs text-slate-700">
                          {formatTimeShort(log.checkInIso)}
                          {log.checkOutIso
                            ? ` → ${formatTimeShort(log.checkOutIso)}`
                            : ` (${t.activeShiftTag})`}
                        </span>
                        {isPendingSync && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                            <CloudOff className="w-3 h-3" />
                            {lang === 'hi' ? 'ऑफलाइन' : 'Offline Pending'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        {log.locationNote}
                        {log.proofNote ? ` · ${log.proofNote}` : ''}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                        <span className="font-mono-tabular text-slate-700">
                          {t.durationPrefix} {formatDurationMinutes(log.durationMinutes)}
                        </span>
                        <span
                          className={
                            log.approvalStatus === 'Approved'
                              ? 'text-emerald-700'
                              : log.approvalStatus === 'Flagged'
                              ? 'text-red-600'
                              : 'text-amber-700'
                          }
                        >
                          {t.verificationPrefix} {translateEnum(log.approvalStatus, lang)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    <input
                      type="text"
                      maxLength={180}
                      value={remarkDrafts[log.id] ?? log.employerNote}
                      onChange={(e) =>
                        setRemarkDrafts((prev) => ({ ...prev, [log.id]: e.target.value }))
                      }
                      placeholder={t.employerRemarkPlaceholder}
                      className="min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-900 sm:w-44 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() =>
                        void reviewAttendance(
                          log.id,
                          'Approved',
                          remarkDrafts[log.id] ?? log.employerNote ?? 'Verified by Admin'
                        )
                      }
                      className="min-h-[42px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {t.approveBtn}
                    </button>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() =>
                        void reviewAttendance(
                          log.id,
                          'Flagged',
                          remarkDrafts[log.id] || 'Please clarify shift location / timing.'
                        )
                      }
                      className="min-h-[42px] px-3.5 py-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      {t.flagBtn}
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: FLEET GPS & TA APPROVALS */}
      {tab === 'gps_ta' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveRates}
            className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-end justify-between gap-4"
          >
            <div className="flex items-center gap-2.5">
              <Settings2 className="w-5 h-5 text-amber-600 shrink-0" />
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  {t.taRatePolicyTitle}
                </h3>
                <p className="text-xs text-slate-500">{t.taRatePolicyDesc}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.perKmRateLabel}
                </label>
                <input
                  type="number"
                  step="0.25"
                  min="0.5"
                  max="50"
                  value={rateInput}
                  onChange={(e) => setRateInput(e.target.value)}
                  className="w-28 min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-300 font-mono-tabular text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.dailyDaLabel}
                </label>
                <input
                  type="number"
                  min="0"
                  max="5000"
                  value={daInput}
                  onChange={(e) => setDaInput(e.target.value)}
                  className="w-28 min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-300 font-mono-tabular text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={busyAction}
                className="min-h-[42px] px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {t.updatePolicyBtn}
              </button>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                {t.taClaimsQueueTitle}
              </h3>
              <span className="text-xs font-mono-tabular text-slate-500">
                {t.claimsCount(filteredTa.length)}
              </span>
            </div>

            {filteredTa.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {taClaims.length === 0
                  ? lang === 'hi'
                    ? 'अभी कोई यात्रा भत्ता (TA) दावा सबमिट नहीं हुआ है।'
                    : 'No TA claims submitted yet.'
                  : lang === 'hi'
                  ? 'इस फ़िल्टर के लिए कोई TA दावा नहीं मिला।'
                  : 'No TA claims found for this filter.'}
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {filteredTa.map((claim) => {
                  const isTerminal = claim.status === 'Reimbursed';
                  const claimOfficerPhotos = photoProofs.filter(
                    (p) => p.officerId === claim.officerId
                  );
                  return (
                    <div
                      key={claim.id}
                      className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        {claimOfficerPhotos.length > 0 && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {claimOfficerPhotos.slice(0, 2).map((ph) => (
                              <button
                                key={ph.id}
                                type="button"
                                onClick={() =>
                                  setPhotoModalState({
                                    activePhoto: ph,
                                    officerPhotos: claimOfficerPhotos,
                                    linkedTa: claim,
                                    eligibleTa: claim.distanceKm >= 2,
                                  })
                                }
                                title={`${ph.proofType} · ${formatTimeShort(ph.capturedAtIso)}`}
                                className="relative w-12 h-12 rounded-lg overflow-hidden border border-slate-300 hover:border-amber-500 bg-slate-900 cursor-pointer shrink-0"
                              >
                                <img
                                  src={ph.dataUrl}
                                  alt={`${ph.proofType} proof for ${claim.officerName}`}
                                  className="w-full h-full object-cover"
                                />
                                <span className="absolute inset-x-0 bottom-0 bg-slate-950/80 text-[8px] font-bold text-amber-300 text-center leading-tight py-0.5 truncate">
                                  {ph.proofType === 'Site Photo' ? 'Site' : ph.proofType}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-bold text-sm text-slate-900">
                              {claim.officerName}
                            </span>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className="text-xs font-semibold text-slate-700">
                              {claim.routeTitle}
                            </span>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className="font-mono-tabular text-xs text-slate-500">
                              {claim.dateKey}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 font-mono-tabular">
                            {claim.distanceKm.toFixed(1)} km × ₹{claim.ratePerKm.toFixed(2)} ={' '}
                            {formatInrExact(claim.travelAmount)} · DA ₹{claim.dailyAllowance} · Toll ₹
                            {claim.tollOtherAmount}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {t.routePrefix} {claim.waypointsSummary || 'Regional visit'} (
                            {claim.lastLat.toFixed(3)}, {claim.lastLng.toFixed(3)})
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
                        <div className="sm:text-right">
                          <div className="font-mono-tabular text-base font-extrabold text-slate-900">
                            {formatInrExact(claim.totalTaAmount)}
                          </div>
                          <div
                            className={`text-xs font-bold ${
                              claim.status === 'Reimbursed'
                                ? 'text-emerald-700'
                                : claim.status === 'Approved'
                                ? 'text-blue-700'
                                : claim.status === 'Queried'
                                ? 'text-red-600'
                                : 'text-amber-700'
                            }`}
                          >
                            {translateEnum(claim.status, lang)}
                          </div>
                        </div>

                        {!isTerminal && (
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              maxLength={180}
                              value={remarkDrafts[claim.id] ?? claim.employerNote}
                              onChange={(e) =>
                                setRemarkDrafts((prev) => ({ ...prev, [claim.id]: e.target.value }))
                              }
                              placeholder={t.noteNeftPlaceholder}
                              className="min-h-[40px] px-2.5 py-1 rounded-xl border border-slate-300 text-xs w-36 focus:outline-none focus:ring-2 focus:ring-amber-500"
                            />
                            {claim.status !== 'Approved' && (
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() =>
                                  void reviewTaClaim(
                                    claim.id,
                                    'Approved',
                                    remarkDrafts[claim.id] || 'Approved for settlement'
                                  )
                                }
                                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5" />
                                {t.approveBtn}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() =>
                                void reviewTaClaim(
                                  claim.id,
                                  'Reimbursed',
                                  remarkDrafts[claim.id] || 'Reimbursed via Baiswara Accounts'
                                )
                              }
                              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              {t.reimburseBtn}
                            </button>
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() =>
                                void reviewTaClaim(
                                  claim.id,
                                  'Queried',
                                  remarkDrafts[claim.id] || 'TA Rejected / Query raised by Admin'
                                )
                              }
                              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
                            >
                              <HelpCircle className="w-3.5 h-3.5" />
                              {lang === 'hi' ? 'अस्वीकृत' : 'Reject'}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: INDIVIDUAL SALES LEADERBOARD & TARGET MANAGEMENT */}
      {tab === 'sales' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
            <h3 className="font-display text-base font-bold text-slate-900 mb-4">
              {t.targetAttainmentChartTitle}
            </h3>
            {leaderboard.length === 0 ? (
              <div className="h-[180px] flex items-center justify-center text-sm text-slate-500 text-center px-4">
                {officers.length === 0
                  ? lang === 'hi'
                    ? "अभी कोई फील्ड अधिकारी नहीं जोड़ा गया है — शुरू करने के लिए 'फील्ड अधिकारी जोड़ें' पर क्लिक करें।"
                    : "No field officers added yet — click 'Add Field Officer' to begin."
                  : lang === 'hi'
                  ? 'चार्ट के लिए कोई डेटा नहीं मिला।'
                  : 'No matching employees to chart.'}
              </div>
            ) : (
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={leaderboard.map((row) => ({
                      name: row.officer.name.split(' ')[0],
                      BookedKW: row.bookedKw,
                      TargetKW: row.officer.monthlyKwTarget,
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} unit=" kW" />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }} />
                    <Bar dataKey="BookedKW" name={t.bookedKwLegend} fill="#D97706" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="TargetKW" name={t.targetKwLegend} fill="#CBD5E1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-slate-900">
                {t.leaderboardTitle}
              </h3>
            </div>
            {leaderboard.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <p className="text-sm text-slate-600 font-medium">
                  {officers.length === 0
                    ? lang === 'hi'
                      ? "अभी कोई फील्ड अधिकारी नहीं जोड़ा गया है — शुरू करने के लिए 'फील्ड अधिकारी जोड़ें' पर क्लिक करें।"
                      : "No field officers added yet — click 'Add Field Officer' to begin."
                    : lang === 'hi'
                    ? 'कोई कर्मचारी मेल नहीं खाता।'
                    : 'No matching employees found.'}
                </p>
                {officers.length === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddOfficer(true);
                      setShowExportPanel(false);
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span>{t.addFieldOfficerBtn}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto thin-scrollbar">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                      <th className="py-3 px-4 whitespace-nowrap">{t.colRankOfficer}</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">{t.colBookedKw}</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">{t.colTargetKw}</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">{t.colBookedRev}</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">{t.colConversion}</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">{t.colFieldKm}</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">{t.colTargets}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {leaderboard.map((row, idx) => {
                      const isEditing = editingTargetId === row.officer.id;
                      return (
                        <tr key={row.officer.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-900 whitespace-nowrap">
                              #{idx + 1} · {row.officer.name}
                            </div>
                            <div className="text-xs text-slate-500 whitespace-nowrap">
                              {row.officer.employeeCode} · {row.officer.territory}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-tabular font-bold text-slate-900 whitespace-nowrap">
                            {row.bookedKw.toFixed(1)} kW
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-600 whitespace-nowrap">
                            {isEditing ? (
                              <input
                                type="number"
                                value={editKwVal}
                                onChange={(e) => setEditKwVal(e.target.value)}
                                className="w-20 px-2 py-1 rounded-lg border border-slate-300 text-right text-xs"
                              />
                            ) : (
                              <span>
                                {row.officer.monthlyKwTarget} kW ({row.pctTarget}%)
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-emerald-700 whitespace-nowrap">
                            {isEditing ? (
                              <input
                                type="number"
                                value={editRevVal}
                                onChange={(e) => setEditRevVal(e.target.value)}
                                className="w-28 px-2 py-1 rounded-lg border border-slate-300 text-right text-xs"
                              />
                            ) : (
                              formatInr(row.bookedRev)
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-700 whitespace-nowrap">
                            {row.conv}% ({row.bookedCount}/{row.totalDeals})
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-600 whitespace-nowrap">
                            {row.officerKm.toFixed(1)} km
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={async () => {
                                    await updateOfficerTargets(
                                      row.officer.id,
                                      parseFloat(editKwVal) || row.officer.monthlyKwTarget,
                                      parseFloat(editRevVal) || row.officer.monthlyRevenueTarget
                                    );
                                    setEditingTargetId(null);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                                >
                                  {t.saveBtn}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingTargetId(null)}
                                  className="px-2 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-600 cursor-pointer"
                                >
                                  {t.cancel}
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTargetId(row.officer.id);
                                  setEditKwVal(String(row.officer.monthlyKwTarget));
                                  setEditRevVal(String(row.officer.monthlyRevenueTarget));
                                }}
                                className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                              >
                                {t.adjustTargetBtn}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                {t.allDealsVerifyTitle}
              </h3>
              <span className="text-xs font-mono-tabular text-slate-500">
                {t.dealsCount(filteredSales.length)}
              </span>
            </div>
            {filteredSales.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {salesRecords.length === 0
                  ? lang === 'hi'
                    ? 'अभी कोई विज़िट दर्ज नहीं है।'
                    : 'No visits logged yet.'
                  : lang === 'hi'
                  ? 'इस खोज के लिए कोई क्लाइंट विज़िट या डील नहीं मिली।'
                  : 'No visits or deals match this search.'}
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {filteredSales.map((deal) => {
                  const meta = extractSolarLeadMeta(deal);
                  return (
                    <div
                      key={deal.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900">
                          {deal.customerName}{' '}
                          <span className="font-normal text-slate-500">
                            · {deal.capacityKw} kW · {translateSolarSpec(meta.connectionType, lang)}{' '}
                            · {translateSolarSpec(meta.roofType, lang)} ({deal.productType})
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5">
                          <span>
                            {t.officerPrefix} {deal.officerName} · {deal.location} ·{' '}
                            {translateEnum(deal.stage, lang)} · {deal.dateKey}
                          </span>
                          {meta.nextFollowUpDate && deal.stage !== 'Order Booked' && (
                            <span className="inline-flex items-center gap-1 font-mono-tabular font-bold text-amber-800">
                              <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                              {lang === 'hi' ? 'फॉलो-अप:' : 'Follow-up:'} {meta.nextFollowUpDate}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <span className="font-mono-tabular font-bold text-sm text-slate-900">
                          {formatInr(deal.amountInr)}
                        </span>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => void toggleVerifySale(deal.id, !deal.employerVerified)}
                          className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap disabled:opacity-50 ${
                            deal.employerVerified
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-900 text-white hover:bg-slate-800'
                          }`}
                        >
                          {deal.employerVerified ? (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" />
                              {t.verifiedLabel}
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {t.verifyDealBtn}
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: AUDIT TRAIL */}
      {tab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900">
              {t.auditLogTitle}
            </h3>
            <span className="text-xs font-mono-tabular text-slate-500">
              {t.eventsCount(filteredAuditLogs.length)}
            </span>
          </div>
          {filteredAuditLogs.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              {auditLogs.length === 0
                ? lang === 'hi'
                  ? 'अभी कोई गतिविधि दर्ज नहीं हुई है।'
                  : 'No activity logged yet.'
                : lang === 'hi'
                ? 'कोई ऑडिट गतिविधि नहीं मिली।'
                : 'No audit events match your current search.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredAuditLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs">
                      <span className="font-bold text-slate-900">{entry.actorName}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-semibold text-amber-800">
                        {translateEnum(entry.actorRole, lang)}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-slate-600">{translateEnum(entry.module, lang)}</span>
                    </div>
                    <p className="text-sm text-slate-700">{entry.actionSummary}</p>
                  </div>
                  <span className="font-mono-tabular text-xs text-slate-500 shrink-0">
                    {formatTimeShort(entry.createdAtIso || '')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {/* PHOTO PROOF VERIFICATION LIGHTBOX MODAL */}
      {photoModalState && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="photo-proof-modal-title"
          onClick={() => setPhotoModalState(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3
                  id="photo-proof-modal-title"
                  className="font-display text-base font-extrabold text-slate-900 truncate"
                >
                  {photoModalState.activePhoto.officerName} ·{' '}
                  <span className="text-amber-700">{photoModalState.activePhoto.proofType}</span>
                </h3>
                <p className="text-xs text-slate-500 font-mono-tabular truncate">
                  {photoModalState.activePhoto.capturedAtIso.slice(0, 10)} ·{' '}
                  {formatTimeShort(photoModalState.activePhoto.capturedAtIso)} · GPS{' '}
                  {photoModalState.activePhoto.lat.toFixed(4)}°N,{' '}
                  {photoModalState.activePhoto.lng.toFixed(4)}°E
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPhotoModalState(null)}
                aria-label="Close photo verification modal"
                className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 bg-slate-950 flex items-center justify-center">
              <img
                src={photoModalState.activePhoto.dataUrl}
                alt={`${photoModalState.activePhoto.proofType} proof for ${photoModalState.activePhoto.officerName}`}
                className="max-h-[360px] w-auto max-w-full rounded-xl object-contain border border-slate-800"
              />
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                  <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  {photoModalState.activePhoto.locationLabel}
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {lang === 'hi' ? 'लाइव कैमरा सत्यापित' : 'Live Camera Verified (No Gallery)'}
                </span>
              </div>

              {photoModalState.officerPhotos.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {photoModalState.officerPhotos.map((ph) => {
                    const selected = ph.id === photoModalState.activePhoto.id;
                    return (
                      <button
                        key={ph.id}
                        type="button"
                        onClick={() =>
                          setPhotoModalState((prev) =>
                            prev ? { ...prev, activePhoto: ph } : null
                          )
                        }
                        className={`relative w-16 h-14 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                          selected ? 'border-amber-500 ring-2 ring-amber-400/50' : 'border-slate-200'
                        }`}
                      >
                        <img
                          src={ph.dataUrl}
                          alt={ph.proofType}
                          className="w-full h-full object-cover bg-slate-900"
                        />
                        <span className="absolute inset-x-0 bottom-0 bg-slate-950/80 text-[9px] font-bold text-white text-center truncate px-0.5">
                          {ph.proofType}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-200">
                {photoModalState.linkedTa &&
                photoModalState.eligibleTa &&
                photoModalState.linkedTa.status !== 'Reimbursed' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono-tabular font-bold text-slate-800 mr-1">
                      TA: {formatInrExact(photoModalState.linkedTa.totalTaAmount)}
                    </span>
                    <button
                      type="button"
                      disabled={busyAction || photoModalState.linkedTa.status === 'Approved'}
                      onClick={async () => {
                        if (!photoModalState.linkedTa) return;
                        await reviewTaClaim(
                          photoModalState.linkedTa.id,
                          'Approved',
                          'Verified live camera photo proof & approved TA'
                        );
                        setPhotoModalState(null);
                      }}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-4 h-4" />
                      {lang === 'hi' ? 'फोटो सत्यापित · TA स्वीकृत करें' : 'Verify Proof & Approve TA'}
                    </button>
                    <button
                      type="button"
                      disabled={busyAction || photoModalState.linkedTa.status === 'Queried'}
                      onClick={async () => {
                        if (!photoModalState.linkedTa) return;
                        await reviewTaClaim(
                          photoModalState.linkedTa.id,
                          'Queried',
                          'Photo proof mismatch — TA rejected by Admin'
                        );
                        setPhotoModalState(null);
                      }}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <X className="w-4 h-4" />
                      {lang === 'hi' ? 'अस्वीकृत' : 'Reject TA'}
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-slate-500">
                    {lang === 'hi'
                      ? 'प्रबंधक द्वारा फोटो प्रूफ निरीक्षण मोड'
                      : 'Admin Photo Proof Inspection'}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => setPhotoModalState(null)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer"
                >
                  {lang === 'hi' ? 'बंद करें' : 'Close'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
