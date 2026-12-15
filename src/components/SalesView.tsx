import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  CloudOff,
  Compass,
  MapPin,
  Plus,
  Search,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAgency } from '../context/AgencyContext';
import {
  CapturedPhotoPayload,
  CustomerType,
  ProductType,
  SaleStage,
  SolarConnectionType,
  SolarRoofType,
} from '../types';
import { BAISWARA_SITES, formatInr, getOffsetDateKey, getTodayDateKey } from '../data/demoData';
import { translateEnum } from '../i18n/translations';
import { captureSafeGps, getGpsStatusText, GpsFallbackReason, GpsMode } from '../utils/gps';
import {
  extractSolarLeadMeta,
  getFutureDateKey,
  translateSolarSpec,
} from '../utils/solarLeadMeta';
import { LiveCameraCapture } from './LiveCameraCapture';

const PRODUCT_TYPES: ProductType[] = ['Mono PERC', 'TOPCon', 'Bifacial', 'Inverter/BOS'];
const CUSTOMER_TYPES: CustomerType[] = ['Residential', 'Commercial', 'Dealer', 'Agricultural'];
const STAGES: SaleStage[] = ['Inquiry', 'Site Survey', 'Quote Sent', 'Order Booked'];
const CAPACITY_DROPDOWN_OPTIONS = ['1', '2', '3', '5', '10', 'Custom'] as const;
type CapacityDropdownOption = (typeof CAPACITY_DROPDOWN_OPTIONS)[number];
const CONNECTION_TYPES: SolarConnectionType[] = ['On-Grid', 'Off-Grid', 'Hybrid'];
const ROOF_TYPES: SolarRoofType[] = ['RCC', 'Tin Shed', 'Ground'];

function estimateDealInr(kw: number, conn: SolarConnectionType): number {
  const ratePerKw = conn === 'Hybrid' ? 54000 : conn === 'Off-Grid' ? 46000 : 38000;
  return Math.round(Math.max(0.5, kw) * ratePerKw);
}

function getNextStage(stage: SaleStage): SaleStage | null {
  const idx = STAGES.indexOf(stage);
  if (idx < 0 || idx >= STAGES.length - 1) return null;
  return STAGES[idx + 1];
}

export const SalesView: React.FC = () => {
  const {
    officers,
    selectedOfficerId,
    salesRecords,
    photoProofs,
    pendingSyncRecordIds,
    isOnline,
    addSalesRecord,
    updateSalesStage,
    updateOfficerTracking,
    setRole,
    busyAction,
    showToast,
    lang,
    t,
  } = useAgency();

  const officer = useMemo(
    () => officers.find((o) => o.id === selectedOfficerId) ?? officers[0] ?? null,
    [officers, selectedOfficerId]
  );

  // Filters
  const [scopeFilter, setScopeFilter] = useState<'mine' | 'all'>('mine');
  const [productFilter, setProductFilter] = useState<'All' | ProductType>('All');
  const [stageFilter, setStageFilter] = useState<'All' | SaleStage>('All');
  const [dateRange, setDateRange] = useState<'all' | '7d' | '30d'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick Client Visit & Solar Sales Form (visible by default for fast mobile logging)
  const [showForm, setShowForm] = useState(true);
  const [customerName, setCustomerName] = useState('');
  const [customerType, setCustomerType] = useState<CustomerType>('Residential');
  const [location, setLocation] = useState('');
  const [productType, setProductType] = useState<ProductType>('TOPCon');
  const [capacityOption, setCapacityOption] = useState<CapacityDropdownOption>('5');
  const [customCapacityKw, setCustomCapacityKw] = useState('15');
  const [connectionType, setConnectionType] = useState<SolarConnectionType>('On-Grid');
  const [roofType, setRoofType] = useState<SolarRoofType>('RCC');
  const [amountInr, setAmountInr] = useState('190000');
  const [nextFollowUpDate, setNextFollowUpDate] = useState(() => getFutureDateKey(2));
  const [stage, setStage] = useState<SaleStage>('Inquiry');
  const [notes, setNotes] = useState('');
  const [sitePhoto, setSitePhoto] = useState<CapturedPhotoPayload | null>(null);
  const [gpsTagging, setGpsTagging] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<{ mode: GpsMode; reason: GpsFallbackReason }>({
    mode: 'simulated',
    reason: 'unsupported',
  });
  const [visitConfirmMsg, setVisitConfirmMsg] = useState<string | null>(null);
  const confirmTimerRef = useRef<number | null>(null);

  const resolvedCapacityKw =
    capacityOption === 'Custom' ? parseFloat(customCapacityKw) || 0 : parseFloat(capacityOption);

  const todayKey = getTodayDateKey();

  useEffect(() => {
    return () => {
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
    };
  }, []);

  const officerDeals = useMemo(
    () => salesRecords.filter((s) => s.officerId === officer?.id),
    [salesRecords, officer?.id]
  );

  const todaysOfficerVisits = useMemo(
    () => officerDeals.filter((d) => d.dateKey === todayKey),
    [officerDeals, todayKey]
  );

  const bookedKw = useMemo(
    () =>
      officerDeals
        .filter((d) => d.stage === 'Order Booked')
        .reduce((acc, d) => acc + d.capacityKw, 0),
    [officerDeals]
  );

  const bookedRevenue = useMemo(
    () =>
      officerDeals
        .filter((d) => d.stage === 'Order Booked')
        .reduce((acc, d) => acc + d.amountInr, 0),
    [officerDeals]
  );

  const conversionRate = useMemo(() => {
    if (officerDeals.length === 0) return 0;
    const booked = officerDeals.filter((d) => d.stage === 'Order Booked').length;
    return Math.round((booked / officerDeals.length) * 100);
  }, [officerDeals]);

  const kwPct = officer
    ? Math.min(100, Math.round((bookedKw / Math.max(1, officer.monthlyKwTarget)) * 100))
    : 0;
  const revPct = officer
    ? Math.min(100, Math.round((bookedRevenue / Math.max(1, officer.monthlyRevenueTarget)) * 100))
    : 0;

  const comparisonChartData = useMemo(() => {
    return officers.map((off) => {
      const offBooked = salesRecords
        .filter((s) => s.officerId === off.id && s.stage === 'Order Booked')
        .reduce((sum, s) => sum + s.capacityKw, 0);
      return {
        name: off.name.split(' ')[0],
        BookedKW: Math.round(offBooked * 10) / 10,
        TargetKW: off.monthlyKwTarget,
      };
    });
  }, [officers, salesRecords]);

  const filteredDeals = useMemo(() => {
    const cutoff7 = getOffsetDateKey(7);
    const cutoff30 = getOffsetDateKey(30);
    const q = searchQuery.trim().toLowerCase();

    return salesRecords.filter((s) => {
      if (scopeFilter === 'mine' && officer && s.officerId !== officer.id) return false;
      if (productFilter !== 'All' && s.productType !== productFilter) return false;
      if (stageFilter !== 'All' && s.stage !== stageFilter) return false;
      if (dateRange === '7d' && s.dateKey < cutoff7) return false;
      if (dateRange === '30d' && s.dateKey < cutoff30) return false;
      if (
        q &&
        !s.customerName.toLowerCase().includes(q) &&
        !s.location.toLowerCase().includes(q) &&
        !s.officerName.toLowerCase().includes(q) &&
        !s.productType.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [salesRecords, scopeFilter, officer, productFilter, stageFilter, dateRange, searchQuery]);

  if (!officer) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs font-medium text-slate-500">{t.bookedCapacity}</div>
            <div className="font-mono-tabular text-2xl font-extrabold text-slate-900 mt-1">0.0 kW</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs font-medium text-slate-500">{t.bookedRevenue}</div>
            <div className="font-mono-tabular text-2xl font-extrabold text-slate-900 mt-1">₹0</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs font-medium text-slate-500">{t.conversionRateLabel}</div>
            <div className="font-mono-tabular text-2xl font-extrabold text-slate-900 mt-1">0%</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs font-medium text-slate-500">
              {lang === 'hi' ? 'दर्ज विज़िट' : 'Logged Visits'}
            </div>
            <div className="font-mono-tabular text-2xl font-extrabold text-slate-900 mt-1">0</div>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <div className="space-y-1.5">
            <h3 className="font-display text-lg font-bold text-slate-900">
              {lang === 'hi' ? 'अभी कोई विज़िट दर्ज नहीं है' : 'No visits logged yet'}
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {t.noOfficerSelectedSales}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRole('employer')}
            className="min-h-[48px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>
              {lang === 'hi'
                ? 'एडमिन व्यू खोलें और फील्ड अधिकारी जोड़ें'
                : "Open Admin View & Click 'Add Field Officer'"}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </div>
    );
  }

  const handleAutoTagGpsLocation = async () => {
    if (gpsTagging) return;
    setGpsTagging(true);
    const res = await captureSafeGps(officer.lastLat, officer.lastLng);
    setGpsStatus({ mode: res.mode, reason: res.reason });
    setLocation(`${officer.territory} (${res.lat.toFixed(4)}, ${res.lng.toFixed(4)})`);
    setGpsTagging(false);
    showToast(getGpsStatusText(res.mode, res.reason, lang), 'info');
  };

  const handleCapacityDropdownChange = (val: CapacityDropdownOption) => {
    setCapacityOption(val);
    const kw = val === 'Custom' ? parseFloat(customCapacityKw) : parseFloat(val);
    if (Number.isFinite(kw) && kw > 0) {
      setAmountInr(String(estimateDealInr(kw, connectionType)));
    }
  };

  const handleConnectionTypeChange = (nextConn: SolarConnectionType) => {
    setConnectionType(nextConn);
    if (Number.isFinite(resolvedCapacityKw) && resolvedCapacityKw > 0) {
      setAmountInr(String(estimateDealInr(resolvedCapacityKw, nextConn)));
    }
  };

  const handleLogDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyAction || gpsTagging) return;

    if (!customerName.trim()) {
      showToast(
        lang === 'hi'
          ? 'क्लाइंट विज़िट दर्ज करने के लिए ग्राहक का नाम लिखें।'
          : 'Enter client name to log a solar visit.',
        'error'
      );
      return;
    }

    if (!Number.isFinite(resolvedCapacityKw) || resolvedCapacityKw < 0.5) {
      showToast(
        lang === 'hi'
          ? 'सही सोलर सिस्टम क्षमता (कम से कम 0.5 kW) दर्ज करें।'
          : 'Enter a valid solar system capacity (minimum 0.5 kW).',
        'error'
      );
      return;
    }

    if (!sitePhoto) {
      showToast(
        lang === 'hi'
          ? 'क्लाइंट साइट विज़िट सेव करने के लिए लाइव कैमरा फोटो अनिवार्य है।'
          : 'Live camera site photo proof is mandatory to log a client visit.',
        'error'
      );
      return;
    }

    const gpsTaggedLocation =
      location.trim() ||
      `${officer.territory} (${officer.lastLat.toFixed(4)}, ${officer.lastLng.toFixed(4)})`;

    const finalKw = Math.round(resolvedCapacityKw * 10) / 10;

    const saved = await addSalesRecord({
      officerId: officer.id,
      customerName: customerName.trim(),
      customerType,
      location: gpsTaggedLocation,
      productType,
      capacityKw: finalKw,
      amountInr: parseFloat(amountInr) || estimateDealInr(finalKw, connectionType),
      stage,
      notes: notes.trim(),
      connectionType,
      roofType,
      nextFollowUpDate: nextFollowUpDate || undefined,
      photoProof: {
        ...sitePhoto,
        locationLabel: `${customerName.trim()} · ${gpsTaggedLocation}`,
      },
    });

    if (saved) {
      await updateOfficerTracking({
        officerId: officer.id,
        trackingActive: true,
        lastLat: officer.lastLat,
        lastLng: officer.lastLng,
        lastLocationName: `${customerName.trim()} · ${gpsTaggedLocation}`.slice(0, 120),
      });

      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
      setVisitConfirmMsg(
        !isOnline
          ? lang === 'hi'
            ? `ऑफलाइन विज़िट सेव हुई! ${customerName.trim()} (${finalKw} kW · ${translateSolarSpec(connectionType, lang)}) · इंटरनेट आने पर ऑटो-सिंक होगी।`
            : `Offline Visit Saved! ${customerName.trim()} (${finalKw} kW · ${connectionType}) · Will auto-sync when online.`
          : lang === 'hi'
          ? `क्लाइंट विज़िट सेव हुई! ${customerName.trim()} (${finalKw} kW · ${translateSolarSpec(connectionType, lang)} · ${translateSolarSpec(roofType, lang)}) · अगला फॉलो-अप: ${nextFollowUpDate || 'सेट नहीं'}।`
          : `Client Visit Logged! ${customerName.trim()} (${finalKw} kW · ${connectionType} · ${roofType})${nextFollowUpDate ? ` · Follow-up: ${nextFollowUpDate}` : ''}.`
      );
      confirmTimerRef.current = window.setTimeout(() => {
        setVisitConfirmMsg(null);
        confirmTimerRef.current = null;
      }, 5500);

      setCustomerName('');
      setLocation('');
      setNotes('');
      setSitePhoto(null);
      setNextFollowUpDate(getFutureDateKey(2));
    }
  };

  const hasActiveFilters =
    productFilter !== 'All' ||
    stageFilter !== 'All' ||
    dateRange !== 'all' ||
    searchQuery.trim() !== '';

  return (
    <div className="space-y-6">
      {/* Header + 48px Toggle Log Visit Form CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
            {lang === 'hi' ? 'दैनिक विज़िट और सोलर बिक्री रिपोर्टिंग' : 'Client Visits & Solar Sales'}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {officer.name} · {t.targetLabel}:{' '}
            <span className="font-mono-tabular">
              {officer.monthlyKwTarget} kW / {formatInr(officer.monthlyRevenueTarget)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="min-h-[48px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-[0.98] text-slate-950 font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-transform cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>
            {showForm
              ? t.closeDealForm
              : lang === 'hi'
              ? 'क्लाइंट विज़िट दर्ज करें'
              : 'Log Client Visit'}
          </span>
        </button>
      </div>

      {/* Inline Green Checkmark Confirmation Card */}
      {visitConfirmMsg && (
        <div
          role="status"
          className="animate-confirm-in bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3 text-emerald-900"
        >
          <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
          <span className="text-sm font-bold">{visitConfirmMsg}</span>
        </div>
      )}

      {/* Quick Client Visit & Solar Sales Reporting Form (Tap-First, Minimal Typing) */}
      {showForm && (
        <form
          onSubmit={handleLogDeal}
          className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-slate-900">
              {lang === 'hi'
                ? `क्लाइंट विज़िट दर्ज करें (${officer.name})`
                : `Log Client Visit (${officer.name})`}
            </h3>
            <span className="text-xs text-emerald-700 font-semibold">
              {lang === 'hi'
                ? 'GPS टैग्ड विज़िट TA पात्रता को सत्यापित करती है'
                : 'GPS-tagged visit verifies Daily TA eligibility'}
            </span>
          </div>

          {/* Row 1: Client Name + Location Auto GPS / Quick Site Select */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t.customerNameLabel}
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={t.customerNamePlaceholder}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {lang === 'hi' ? 'लोकेशन (ऑटो GPS या साइट चुनें)' : 'Location (Auto GPS or Quick Pick)'}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={100}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={`${officer.territory} (${officer.lastLat.toFixed(2)}, ${officer.lastLng.toFixed(2)})`}
                  className="flex-1 min-w-0 min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <button
                  type="button"
                  disabled={gpsTagging}
                  onClick={() => void handleAutoTagGpsLocation()}
                  className="min-h-[48px] px-3.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Compass className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>{gpsTagging ? t.locating : 'GPS'}</span>
                </button>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <select
                  aria-label="Quick pick Baiswara site"
                  value=""
                  onChange={(e) => {
                    if (e.target.value) setLocation(e.target.value);
                  }}
                  className="text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-amber-500"
                >
                  <option value="">
                    {lang === 'hi' ? 'त्वरित क्षेत्र चुनें...' : 'Quick-pick Baiswara site...'}
                  </option>
                  {BAISWARA_SITES.map((s) => (
                    <option key={s.id} value={`${s.name}, ${s.town}`}>
                      {s.name} ({s.town})
                    </option>
                  ))}
                </select>
                <span className="text-[11px] text-slate-500 truncate">
                  {getGpsStatusText(gpsStatus.mode, gpsStatus.reason, lang)}
                </span>
              </div>
            </div>
          </div>

          {/* Row 2: System Capacity Dropdown (1kW, 2kW, 3kW, 5kW, 10kW, Custom) + Estimated Deal Value + Next Follow-up Date */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            <div className="md:col-span-4">
              <label
                htmlFor="solar-capacity-select"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                {lang === 'hi' ? 'सोलर सिस्टम क्षमता (System Capacity)' : 'System Capacity (kW)'}
              </label>
              <div className="flex gap-2">
                <select
                  id="solar-capacity-select"
                  value={capacityOption}
                  onChange={(e) =>
                    handleCapacityDropdownChange(e.target.value as CapacityDropdownOption)
                  }
                  className="flex-1 min-w-0 min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-mono-tabular text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  {CAPACITY_DROPDOWN_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt === 'Custom'
                        ? lang === 'hi'
                          ? 'कस्टम (Custom kW)'
                          : 'Custom (Enter kW)'
                        : `${opt} kW`}
                    </option>
                  ))}
                </select>
                {capacityOption === 'Custom' && (
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="5000"
                    required
                    value={customCapacityKw}
                    onChange={(e) => {
                      setCustomCapacityKw(e.target.value);
                      const kw = parseFloat(e.target.value);
                      if (Number.isFinite(kw) && kw > 0) {
                        setAmountInr(String(estimateDealInr(kw, connectionType)));
                      }
                    }}
                    placeholder="kW"
                    aria-label="Custom solar system capacity in kW"
                    className="w-24 min-h-[48px] px-3 py-2 rounded-xl border border-amber-400 bg-amber-50/40 font-mono-tabular text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                )}
              </div>
            </div>

            <div className="md:col-span-4">
              <label
                htmlFor="solar-deal-value"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                {lang === 'hi' ? 'अनुमानित डील मूल्य (₹)' : 'Estimated Deal Value (₹)'}
              </label>
              <input
                id="solar-deal-value"
                type="number"
                min="1000"
                max="500000000"
                required
                value={amountInr}
                onChange={(e) => setAmountInr(e.target.value)}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono-tabular text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="md:col-span-4">
              <label
                htmlFor="solar-followup-date"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                {lang === 'hi' ? 'अगली फॉलो-अप तिथि' : 'Next Follow-up Date'}
              </label>
              <input
                id="solar-followup-date"
                type="date"
                value={nextFollowUpDate}
                onChange={(e) => setNextFollowUpDate(e.target.value)}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-mono-tabular text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <div className="mt-1.5 flex items-center gap-1.5">
                {[
                  { days: 0, label: lang === 'hi' ? 'आज' : 'Today' },
                  { days: 2, label: lang === 'hi' ? '+2 दिन' : '+2 Days' },
                  { days: 7, label: lang === 'hi' ? '+7 दिन' : '+7 Days' },
                ].map((preset) => {
                  const dt = getFutureDateKey(preset.days);
                  const active = nextFollowUpDate === dt;
                  return (
                    <button
                      key={preset.days}
                      type="button"
                      onClick={() => setNextFollowUpDate(dt)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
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
            </div>
          </div>

          {/* Row 2B: Connection Type (On-Grid, Off-Grid, Hybrid) + Roof Type (RCC, Tin Shed, Ground) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {lang === 'hi' ? 'कनेक्शन प्रकार (Connection Type)' : 'Connection Type'}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {CONNECTION_TYPES.map((ct) => (
                  <button
                    key={ct}
                    type="button"
                    onClick={() => handleConnectionTypeChange(ct)}
                    className={`min-h-[48px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-colors cursor-pointer text-center ${
                      connectionType === ct
                        ? 'bg-slate-900 text-amber-400 border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {translateSolarSpec(ct, lang)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {lang === 'hi' ? 'छत / साइट प्रकार (Roof Type)' : 'Roof Type'}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {ROOF_TYPES.map((rt) => (
                  <button
                    key={rt}
                    type="button"
                    onClick={() => setRoofType(rt)}
                    className={`min-h-[48px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-colors cursor-pointer text-center ${
                      roofType === rt
                        ? 'bg-amber-50 border-amber-500 text-slate-950'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {translateSolarSpec(rt, lang)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Row 3: One-Tap Lead Status Toggle Chips (48px) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {lang === 'hi' ? 'लीड स्थिति चुनें (1-टैप)' : 'Tap Lead Status'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {STAGES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStage(st)}
                  className={`min-h-[48px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-colors cursor-pointer text-center ${
                    stage === st
                      ? st === 'Order Booked'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {translateEnum(st, lang)}
                </button>
              ))}
            </div>
          </div>

          {/* Row 4: Quick-Tap Product & Segment + Optional Visit Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t.solarProductLabel}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {PRODUCT_TYPES.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setProductType(p)}
                    className={`min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      productType === p
                        ? 'bg-amber-50 border-amber-500 text-slate-950 font-bold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t.customerSegmentLabel}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {CUSTOMER_TYPES.map((ct) => (
                  <button
                    key={ct}
                    type="button"
                    onClick={() => setCustomerType(ct)}
                    className={`min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      customerType === ct
                        ? 'bg-amber-50 border-amber-500 text-slate-950 font-bold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {translateEnum(ct, lang)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Mandatory Live Camera Photo Proof for Client Site Visit */}
          <LiveCameraCapture
            lang={lang}
            officerName={officer.name}
            lat={officer.lastLat}
            lng={officer.lastLng}
            locationLabel={
              customerName.trim()
                ? `${customerName.trim()} · ${location.trim() || officer.territory}`
                : location.trim() || officer.territory
            }
            allowedTypes={['Site Photo', 'Selfie', 'Odometer']}
            defaultType="Site Photo"
            value={sitePhoto}
            onChange={setSitePhoto}
            titleEn="Mandatory Live Client Site Photo (Gallery Upload Disabled)"
            titleHi="अनिवार्य लाइव क्लाइंट साइट फोटो (गैलरी अपलोड बंद)"
            contextLabel="SITE VISIT CAM"
          />

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-7">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {lang === 'hi' ? 'विज़िट नोट्स (वैकल्पिक)' : 'Visit Notes (Optional)'}
              </label>
              <input
                type="text"
                maxLength={300}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t.panelSpecPlaceholder}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="sm:col-span-5">
              <button
                type="submit"
                disabled={busyAction || gpsTagging || !sitePhoto}
                className="w-full min-h-[54px] px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.98] text-white font-display text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2 transition-transform cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
              >
                <CheckCircle2 className="w-5 h-5 text-amber-400 shrink-0" />
                <span>
                  {busyAction
                    ? t.saving
                    : !sitePhoto
                    ? lang === 'hi'
                      ? 'फोटो लें → विज़िट दर्ज करें'
                      : 'Capture Site Photo → Log Visit'
                    : lang === 'hi'
                    ? 'क्लाइंट विज़िट दर्ज करें'
                    : 'Log Client Visit'}
                </span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Today's Logged Client Visits Card */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600" />
            <h3 className="font-display text-sm font-bold text-slate-900">
              {lang === 'hi'
                ? `आज की लॉग की गई क्लाइंट विज़िट (${todayKey})`
                : `Today's Logged Client Visits (${todayKey})`}
            </h3>
          </div>
          <span className="font-mono-tabular text-xs font-semibold text-slate-600">
            {todaysOfficerVisits.length} {lang === 'hi' ? 'विज़िट' : 'visits'}
          </span>
        </div>

        {todaysOfficerVisits.length === 0 ? (
          <div className="px-5 py-7 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700">
              {lang === 'hi' ? 'अभी कोई विज़िट दर्ज नहीं है' : 'No visits logged yet'}
            </p>
            <p className="text-xs text-slate-500">
              {lang === 'hi'
                ? `${officer.name} द्वारा आज पहली GPS क्लाइंट विज़िट दर्ज करें और दैनिक TA अनलॉक करें।`
                : `Log ${officer.name}'s first GPS-tagged client visit above to unlock Daily TA.`}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {todaysOfficerVisits.map((visit) => {
              const visitPhoto = photoProofs.find((p) => p.recordId === visit.id);
              const isPendingSync = pendingSyncRecordIds.has(visit.id);
              const meta = extractSolarLeadMeta(visit);
              return (
                <div
                  key={visit.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {visitPhoto && (
                      <img
                        src={visitPhoto.dataUrl}
                        alt={`Site photo for ${visit.customerName}`}
                        className="w-12 h-12 rounded-lg object-cover border border-slate-200 bg-slate-900 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                        <span className="font-bold text-slate-900">{visit.customerName}</span>
                        <span className="text-slate-300">·</span>
                        <span className="font-mono-tabular font-semibold text-amber-800">
                          {visit.capacityKw} kW
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-xs font-semibold text-slate-700">
                          {translateSolarSpec(meta.connectionType, lang)} ·{' '}
                          {translateSolarSpec(meta.roofType, lang)}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-xs font-semibold text-blue-700">
                          {translateEnum(visit.stage, lang)}
                        </span>
                        {isPendingSync && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                            <CloudOff className="w-3 h-3" />
                            {lang === 'hi' ? 'ऑफलाइन · सिंक लंबित' : 'Offline · Pending Sync'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{visit.location}</span>
                        </span>
                        {meta.nextFollowUpDate && (
                          <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-amber-800">
                            <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                            {lang === 'hi' ? 'फॉलो-अप:' : 'Follow-up:'} {meta.nextFollowUpDate}
                          </span>
                        )}
                        {meta.cleanNotes && (
                          <span className="truncate">· {meta.cleanNotes}</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-sm font-bold text-slate-900 shrink-0">
                    {formatInr(visit.amountInr)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4-Column Individual KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500">{t.bookedCapacity}</div>
          <div className="font-mono-tabular text-2xl font-extrabold text-slate-900 mt-1">
            {bookedKw.toFixed(1)} kW
          </div>
          <div className="mt-3 w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 rounded-full transition-all"
              style={{ width: `${kwPct}%` }}
            />
          </div>
          <div className="text-xs text-slate-500 mt-1.5 font-mono-tabular">
            {t.ofKwTarget(kwPct, officer.monthlyKwTarget)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500">{t.bookedRevenue}</div>
          <div className="font-mono-tabular text-2xl font-extrabold text-slate-900 mt-1">
            {formatInr(bookedRevenue)}
          </div>
          <div className="mt-3 w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-slate-900 rounded-full transition-all"
              style={{ width: `${revPct}%` }}
            />
          </div>
          <div className="text-xs text-slate-500 mt-1.5 font-mono-tabular">
            {t.ofRevTarget(revPct, formatInr(officer.monthlyRevenueTarget))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500">{t.conversionRateLabel}</div>
          <div className="font-mono-tabular text-2xl font-extrabold text-emerald-700 mt-1">
            {conversionRate}%
          </div>
          <div className="text-xs text-slate-500 mt-3">
            {t.bookedOutOfLogged(
              officerDeals.filter((d) => d.stage === 'Order Booked').length,
              officerDeals.length
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500">{t.openPipelineValue}</div>
          <div className="font-mono-tabular text-2xl font-extrabold text-slate-900 mt-1">
            {formatInr(
              officerDeals
                .filter((d) => d.stage !== 'Order Booked')
                .reduce((acc, d) => acc + d.amountInr, 0)
            )}
          </div>
          <div className="text-xs text-slate-500 mt-3">
            {t.activeQuotesSurveys(
              officerDeals.filter((d) => d.stage !== 'Order Booked').length
            )}
          </div>
        </div>
      </div>

      {/* Team Comparison Chart with Empty State Guard */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-amber-600 shrink-0" />
            <h3 className="font-display text-base font-bold text-slate-900">
              {t.comparisonChartTitle}
            </h3>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-amber-500 inline-block" /> {t.bookedKwLegend}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-slate-300 inline-block" /> {t.targetKwLegend}
            </span>
          </div>
        </div>
        {comparisonChartData.length === 0 ? (
          <div className="h-[180px] flex items-center justify-center text-sm text-slate-500">
            {lang === 'hi' ? 'चार्ट के लिए अभी बिक्री डेटा उपलब्ध नहीं है।' : 'No team sales data available yet.'}
          </div>
        ) : (
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonChartData} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} unit=" kW" />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #E2E8F0',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="BookedKW" name={t.bookedKwLegend} fill="#F59E0B" radius={[6, 6, 0, 0]} />
                <Bar dataKey="TargetKW" name={t.targetKwLegend} fill="#CBD5E1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Filter Bar + Complete Pipeline Records List */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setScopeFilter('mine')}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  scopeFilter === 'mine'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.officersDealsTab(officer.name.split(' ')[0])}
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter('all')}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  scopeFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.allAgencyDealsTab(salesRecords.length)}
              </button>
            </div>

            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchSalesPlaceholder}
                className="w-full min-h-[44px] pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400 mr-1" />
            <select
              aria-label={t.allProducts}
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value as 'All' | ProductType)}
              className="min-h-[40px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-800 font-medium"
            >
              <option value="All">{t.allProducts}</option>
              {PRODUCT_TYPES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              aria-label={t.allStages}
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value as 'All' | SaleStage)}
              className="min-h-[40px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-800 font-medium"
            >
              <option value="All">{t.allStages}</option>
              {STAGES.map((st) => (
                <option key={st} value={st}>
                  {translateEnum(st, lang)}
                </option>
              ))}
            </select>

            <select
              aria-label={t.allDates}
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as 'all' | '7d' | '30d')}
              className="min-h-[40px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-800 font-medium"
            >
              <option value="all">{t.allDates}</option>
              <option value="7d">{t.last7Days}</option>
              <option value="30d">{t.last30Days}</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setProductFilter('All');
                  setStageFilter('All');
                  setDateRange('all');
                  setSearchQuery('');
                }}
                className="min-h-[40px] px-3 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
              >
                {lang === 'hi' ? 'फ़िल्टर हटाएँ' : 'Clear Filters'}
              </button>
            )}
          </div>
        </div>

        {filteredDeals.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700">
              {hasActiveFilters
                ? lang === 'hi'
                  ? 'फ़िल्टर से कोई विज़िट नहीं मिली'
                  : 'No visits match your filters'
                : lang === 'hi'
                ? 'अभी कोई विज़िट दर्ज नहीं है'
                : 'No visits logged yet'}
            </p>
            <p className="text-xs text-slate-500">{t.noSalesMatch}</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredDeals.map((deal) => {
              const nextSt = getNextStage(deal.stage);
              const meta = extractSolarLeadMeta(deal);
              return (
                <div
                  key={deal.id}
                  className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-bold text-sm text-slate-900">
                        {deal.customerName}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-xs font-medium text-slate-600">
                        {translateEnum(deal.customerType, lang)} · {deal.location}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                      <span className="font-mono-tabular font-bold text-slate-900">
                        {deal.capacityKw} kW
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-semibold text-amber-800">
                        {translateSolarSpec(meta.connectionType, lang)}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-medium text-slate-700">
                        {translateSolarSpec(meta.roofType, lang)}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span>{deal.productType}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span>{deal.officerName}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono-tabular text-slate-500">{deal.dateKey}</span>
                      {meta.nextFollowUpDate && deal.stage !== 'Order Booked' && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono-tabular font-bold text-amber-800">
                            <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                            {lang === 'hi' ? 'फॉलो-अप:' : 'Follow-up:'} {meta.nextFollowUpDate}
                          </span>
                        </>
                      )}
                    </div>
                    {meta.cleanNotes && (
                      <p className="text-xs text-slate-500 truncate max-w-2xl">
                        {meta.cleanNotes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-4 shrink-0">
                    <div className="text-left md:text-right">
                      <div className="font-mono-tabular text-base font-extrabold text-slate-900">
                        {formatInr(deal.amountInr)}
                      </div>
                      <div className="flex items-center md:justify-end gap-2 text-xs font-semibold">
                        <span
                          className={
                            deal.stage === 'Order Booked'
                              ? 'text-emerald-700'
                              : deal.stage === 'Quote Sent'
                              ? 'text-blue-700'
                              : 'text-amber-700'
                          }
                        >
                          {translateEnum(deal.stage, lang)}
                        </span>
                        {deal.employerVerified && (
                          <span className="text-emerald-700 inline-flex items-center gap-0.5">
                            <CheckCircle2 className="w-3.5 h-3.5" /> {t.verifiedLabel}
                          </span>
                        )}
                      </div>
                    </div>

                    {nextSt && (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() =>
                          void updateSalesStage(
                            deal.id,
                            nextSt,
                            'Field Officer',
                            officer.name
                          )
                        }
                        className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-900 hover:text-white text-slate-800 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                      >
                        {translateEnum(nextSt, lang)}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
