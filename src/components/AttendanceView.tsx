import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  CloudOff,
  Coffee,
  Compass,
  LogIn,
  LogOut,
  MapPin,
  Navigation,
  Play,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useAgency } from '../context/AgencyContext';
import { CapturedPhotoPayload, SaleStage, ShiftType } from '../types';
import {
  BAISWARA_SITES,
  buildMonthlyAttendanceCalendar,
  formatDurationMinutes,
  formatInr,
  formatTimeShort,
  getTodayDateKey,
} from '../data/demoData';
import { translateEnum } from '../i18n/translations';
import { captureSafeGps, getGpsStatusText, GpsFallbackReason, GpsMode } from '../utils/gps';
import {
  extractSolarLeadMeta,
  getFutureDateKey,
  translateSolarSpec,
} from '../utils/solarLeadMeta';
import { LiveCameraCapture } from './LiveCameraCapture';

const SHIFT_TYPES: ShiftType[] = ['Field Visit', 'Dealer Meet', 'Site Survey'];
const QUICK_START_LOCATIONS = BAISWARA_SITES.slice(0, 4);
const FOLLOWUP_STAGE_FLOW: SaleStage[] = ['Inquiry', 'Site Survey', 'Quote Sent', 'Order Booked'];

function getNextLeadStage(stage: SaleStage): SaleStage | null {
  const idx = FOLLOWUP_STAGE_FLOW.indexOf(stage);
  if (idx < 0 || idx >= FOLLOWUP_STAGE_FLOW.length - 1) return null;
  return FOLLOWUP_STAGE_FLOW[idx + 1];
}

function formatLiveTimer(checkInIso: string, nowMs: number): string {
  const start = Date.parse(checkInIso);
  if (Number.isNaN(start)) return '00:00:00';
  const diffSec = Math.max(0, Math.floor((nowMs - start) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface AttendanceViewProps {
  onQuickLogVisit?: () => void;
}

export const AttendanceView: React.FC<AttendanceViewProps> = ({ onQuickLogVisit }) => {
  const {
    officers,
    selectedOfficerId,
    attendanceLogs,
    salesRecords,
    photoProofs,
    pendingSyncRecordIds,
    isOnline,
    checkInOfficer,
    toggleBreakOfficer,
    checkOutOfficer,
    updateOfficerTracking,
    updateSalesStage,
    updateSalesFollowUpDate,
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

  const [shiftType, setShiftType] = useState<ShiftType>('Field Visit');
  const [locationNote, setLocationNote] = useState('');
  const [proofNote, setProofNote] = useState('');
  const [punchInPhoto, setPunchInPhoto] = useState<CapturedPhotoPayload | null>(null);
  const [punchOutPhoto, setPunchOutPhoto] = useState<CapturedPhotoPayload | null>(null);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsState, setGpsState] = useState<{ mode: GpsMode; reason: GpsFallbackReason }>({
    mode: 'simulated',
    reason: 'unsupported',
  });
  const [simStep, setSimStep] = useState(1);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [confirmBanner, setConfirmBanner] = useState<string | null>(null);
  const confirmTimerRef = useRef<number | null>(null);

  const todayKey = getTodayDateKey();
  const monthLabel = useMemo(
    () =>
      new Date().toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
        month: 'long',
        year: 'numeric',
      }),
    [lang]
  );

  const officerLogs = useMemo(
    () => attendanceLogs.filter((l) => l.officerId === officer?.id),
    [attendanceLogs, officer?.id]
  );

  const activeLog = useMemo(
    () =>
      officerLogs.find(
        (l) => l.status === 'Checked In' || l.status === 'On Break' || l.status === 'Late'
      ) ?? null,
    [officerLogs]
  );

  // Today's & Overdue Solar Lead Follow-ups for the active field employee
  const { dueFollowUps, upcomingFollowUpCount } = useMemo(() => {
    if (!officer) return { dueFollowUps: [], upcomingFollowUpCount: 0 };
    const due: Array<{
      deal: (typeof salesRecords)[number];
      meta: ReturnType<typeof extractSolarLeadMeta>;
      isOverdue: boolean;
    }> = [];
    let upcoming = 0;

    for (const deal of salesRecords) {
      if (deal.officerId !== officer.id || deal.stage === 'Order Booked') continue;
      const meta = extractSolarLeadMeta(deal);
      if (!meta.nextFollowUpDate) continue;
      if (meta.nextFollowUpDate <= todayKey) {
        due.push({
          deal,
          meta,
          isOverdue: meta.nextFollowUpDate < todayKey,
        });
      } else {
        upcoming += 1;
      }
    }

    due.sort((a, b) => a.meta.nextFollowUpDate.localeCompare(b.meta.nextFollowUpDate));
    return { dueFollowUps: due, upcomingFollowUpCount: upcoming };
  }, [salesRecords, officer, todayKey]);

  const monthlyCells = useMemo(
    () => (officer ? buildMonthlyAttendanceCalendar(officer.id, officerLogs) : []),
    [officer, officerLogs]
  );

  const monthlySummary = useMemo(() => {
    let present = 0;
    let onField = 0;
    let late = 0;
    let absent = 0;
    for (const c of monthlyCells) {
      if (c.status === 'Present') present += 1;
      else if (c.status === 'On Field') onField += 1;
      else if (c.status === 'Late') late += 1;
      else if (c.status === 'Absent') absent += 1;
    }
    return { present, onField, late, absent };
  }, [monthlyCells]);

  useEffect(() => {
    if (!activeLog) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeLog]);

  useEffect(() => {
    return () => {
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
    };
  }, []);

  const triggerConfirmBanner = (msg: string) => {
    if (confirmTimerRef.current !== null) {
      window.clearTimeout(confirmTimerRef.current);
    }
    setConfirmBanner(msg);
    confirmTimerRef.current = window.setTimeout(() => {
      setConfirmBanner(null);
      confirmTimerRef.current = null;
    }, 5500);
  };

  if (!officer) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs font-medium text-slate-500">
              {lang === 'hi' ? 'फील्ड स्टाफ' : 'Field Staff'}
            </div>
            <div className="font-mono-tabular text-2xl font-extrabold text-slate-900 mt-1">0</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs font-medium text-slate-500">
              {lang === 'hi' ? 'तय दूरी' : 'Distance'}
            </div>
            <div className="font-mono-tabular text-2xl font-extrabold text-slate-900 mt-1">0.0 km</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs font-medium text-slate-500">
              {lang === 'hi' ? 'यात्रा भत्ता (TA)' : 'Approved TA'}
            </div>
            <div className="font-mono-tabular text-2xl font-extrabold text-slate-900 mt-1">₹0.00</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs font-medium text-slate-500">
              {lang === 'hi' ? 'बिकी क्षमता / राजस्व' : 'Capacity / Revenue'}
            </div>
            <div className="font-mono-tabular text-xl font-extrabold text-slate-900 mt-1">
              0.0 kW · ₹0
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <div className="space-y-1.5">
            <h3 className="font-display text-lg font-bold text-slate-900">
              {lang === 'hi' ? 'अभी कोई फील्ड अधिकारी नहीं जोड़ा गया है' : 'No field officers added yet'}
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {t.noOfficerSelectedAtt}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRole('employer')}
            className="min-h-[48px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-display text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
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

  const todayLogs = officerLogs.filter((l) => l.dateKey === todayKey);
  const dailyBadge: 'On Field' | 'Present' | 'Late' | 'Absent' = activeLog
    ? activeLog.status === 'Late'
      ? 'Late'
      : 'On Field'
    : todayLogs.some((l) => l.status === 'Checked Out')
    ? 'Present'
    : 'Absent';

  const handlePunchIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyAction || gpsBusy || activeLog) return;

    if (!punchInPhoto) {
      showToast(
        lang === 'hi'
          ? 'पंच-इन करने से पहले लाइव कैमरा फोटो (सेल्फी या ओडोमीटर) लेना अनिवार्य है।'
          : 'Live camera photo proof (Selfie or Odometer) is mandatory before Punch-In.',
        'error'
      );
      return;
    }

    setGpsBusy(true);
    const coords = await captureSafeGps(officer.lastLat, officer.lastLng);
    setGpsState({ mode: coords.mode, reason: coords.reason });
    setGpsBusy(false);

    const baseLocation = locationNote.trim() || officer.lastLocationName || officer.territory;
    const gpsTaggedLoc = `GPS ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)} · ${baseLocation}`;

    await updateOfficerTracking({
      officerId: officer.id,
      trackingActive: true,
      lastLat: coords.lat,
      lastLng: coords.lng,
      lastLocationName: baseLocation,
    });

    const ok = await checkInOfficer({
      officerId: officer.id,
      shiftType,
      locationNote: gpsTaggedLoc,
      proofNote:
        proofNote.trim() ||
        (coords.mode === 'live'
          ? 'Live GPS Punch-In verified'
          : 'Simulated regional GPS Punch-In verified'),
      photoProof: {
        ...punchInPhoto,
        lat: coords.lat,
        lng: coords.lng,
        locationLabel: baseLocation,
      },
    });

    if (ok) {
      const timeStr = formatTimeShort(new Date().toISOString());
      triggerConfirmBanner(
        !isOnline
          ? lang === 'hi'
            ? `ऑफलाइन पंच-इन सेव हुआ (${timeStr}) · लाइव ${punchInPhoto.proofType} संलग्न · इंटरनेट आने पर ऑटो-सिंक होगा।`
            : `Offline Punch-In saved (${timeStr}) with live ${punchInPhoto.proofType} · Will auto-sync when online.`
          : lang === 'hi'
          ? `काम शुरू हो गया! ${timeStr} पर पंच-इन दर्ज (${punchInPhoto.proofType} + ${coords.mode === 'live' ? 'लाइव GPS' : 'सिमुलेटेड GPS'})`
          : `Work Started! Punched in at ${timeStr} (${punchInPhoto.proofType} + ${coords.mode === 'live' ? 'Live GPS' : 'Simulated GPS'})`
      );
      setLocationNote('');
      setProofNote('');
      setPunchInPhoto(null);
    }
  };

  const handlePunchOut = async () => {
    if (!activeLog || busyAction || gpsBusy) return;

    if (!punchOutPhoto) {
      showToast(
        lang === 'hi'
          ? 'पंच-आउट करने से पहले लाइव कैमरा फोटो (सेल्फी या ओडोमीटर) लेना अनिवार्य है।'
          : 'Live camera photo proof (Selfie or Odometer) is mandatory before Punch-Out.',
        'error'
      );
      return;
    }

    setGpsBusy(true);
    const coords = await captureSafeGps(officer.lastLat, officer.lastLng);
    setGpsState({ mode: coords.mode, reason: coords.reason });
    setGpsBusy(false);

    await updateOfficerTracking({
      officerId: officer.id,
      trackingActive: false,
      lastLat: coords.lat,
      lastLng: coords.lng,
      lastLocationName: officer.lastLocationName,
    });

    const gpsSuffix = `Punch-Out GPS (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`;
    const combinedProof = [proofNote.trim(), gpsSuffix].filter(Boolean).join(' · ');

    const ok = await checkOutOfficer(activeLog.id, officer.id, combinedProof, {
      ...punchOutPhoto,
      lat: coords.lat,
      lng: coords.lng,
      locationLabel: officer.lastLocationName || officer.territory,
    });
    if (ok) {
      const timeStr = formatTimeShort(new Date().toISOString());
      triggerConfirmBanner(
        !isOnline
          ? lang === 'hi'
            ? `ऑफलाइन पंच-आउट सेव हुआ (${timeStr}) · इंटरनेट आने पर ऑटो-सिंक होगा।`
            : `Offline Punch-Out saved (${timeStr}) · Will auto-sync when online.`
          : lang === 'hi'
          ? `काम समाप्त! ${timeStr} पर लाइव फोटो प्रूफ सहित पंच-आउट सेव हो गया।`
          : `Work Ended! Punched out safely at ${timeStr} with live photo proof.`
      );
      setProofNote('');
      setPunchOutPhoto(null);
    }
  };

  const handleSimulateGpsMove = async () => {
    if (busyAction || gpsBusy) return;
    const nextSite = BAISWARA_SITES[simStep % BAISWARA_SITES.length];
    setSimStep((s) => s + 1);
    setGpsState({ mode: 'simulated', reason: 'unsupported' });
    await updateOfficerTracking({
      officerId: officer.id,
      trackingActive: true,
      lastLat: nextSite.lat,
      lastLng: nextSite.lng,
      lastLocationName: `${nextSite.name}, ${nextSite.town}`,
    });
    showToast(
      lang === 'hi'
        ? `सिमुलेटेड GPS स्थान अपडेट: ${nextSite.name} (${nextSite.lat.toFixed(4)}, ${nextSite.lng.toFixed(4)})`
        : `Simulated GPS updated to ${nextSite.name} (${nextSite.lat.toFixed(4)}, ${nextSite.lng.toFixed(4)})`
    );
  };

  const totalLoggedMinutes = officerLogs.reduce((acc, l) => {
    if (l.status === 'Checked Out') return acc + l.durationMinutes;
    return acc + Math.max(0, Math.round((nowMs - Date.parse(l.checkInIso)) / 60000));
  }, 0);

  return (
    <div className="space-y-6">
      {/* Top Section Header with Daily Status & 48px Simulate GPS Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
            {t.attTitle}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {officer.name} · {officer.employeeCode} · {todayKey} ·{' '}
            <span
              className={`font-bold ${
                dailyBadge === 'On Field' || dailyBadge === 'Present'
                  ? 'text-emerald-700'
                  : dailyBadge === 'Late'
                  ? 'text-amber-700'
                  : 'text-red-600'
              }`}
            >
              {translateEnum(dailyBadge, lang)}
            </span>
          </p>
        </div>

        <button
          type="button"
          disabled={busyAction || gpsBusy}
          onClick={() => void handleSimulateGpsMove()}
          className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:scale-[0.98] text-slate-800 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-transform cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          <Navigation className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{lang === 'hi' ? 'जीपीएस मूवमेंट सिमुलेट करें' : 'Simulate GPS Movement'}</span>
        </button>
      </div>

      {/* Inline Green Checkmark Confirmation Banner */}
      {confirmBanner && (
        <div
          role="status"
          className="animate-confirm-in bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 text-emerald-900">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
            <span className="text-sm font-bold">{confirmBanner}</span>
          </div>
          {activeLog && onQuickLogVisit && (
            <button
              type="button"
              onClick={onQuickLogVisit}
              className="min-h-[48px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{lang === 'hi' ? 'अब क्लाइंट विज़िट दर्ज करें' : 'Log Client Visit Now'}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          )}
        </div>
      )}

      {/* Today's Follow-ups Reminder Card (Employee Home Screen) */}
      <div className="bg-white border border-amber-300/80 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 bg-amber-50/80 border-b border-amber-200/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
              <BellRing className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900">
                {lang === 'hi' ? 'आज के फॉलो-अप रिमाइंडर' : "Today's Follow-ups"}
              </h3>
              <p className="text-xs text-slate-600">
                {lang === 'hi'
                  ? `${officer.name} के लिए लंबित सोलर लीड्स (${todayKey})`
                  : `Due solar client leads for ${officer.name} (${todayKey})`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono-tabular font-bold">
            <span className={dueFollowUps.length > 0 ? 'text-amber-800' : 'text-emerald-700'}>
              {dueFollowUps.length} {lang === 'hi' ? 'आज देय' : 'due today'}
            </span>
            {upcomingFollowUpCount > 0 && (
              <>
                <span className="text-slate-300">·</span>
                <span className="text-slate-600">
                  {upcomingFollowUpCount} {lang === 'hi' ? 'आगामी' : 'upcoming'}
                </span>
              </>
            )}
          </div>
        </div>

        {dueFollowUps.length === 0 ? (
          <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-emerald-800">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span className="text-sm font-semibold">
                {lang === 'hi'
                  ? 'आज के सभी सोलर लीड फॉलो-अप पूरे हो चुके हैं!'
                  : 'All caught up! No solar follow-ups due today.'}
              </span>
            </div>
            {onQuickLogVisit && (
              <button
                type="button"
                onClick={onQuickLogVisit}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{lang === 'hi' ? 'नई सोलर विज़िट जोड़ें' : 'Add New Solar Visit'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {dueFollowUps.map(({ deal, meta, isOverdue }) => {
              const nextSt = getNextLeadStage(deal.stage);
              return (
                <div
                  key={deal.id}
                  className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-amber-50/30 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                      <span className="font-extrabold text-slate-900">{deal.customerName}</span>
                      <span className="text-slate-300">·</span>
                      <span className="font-mono-tabular font-bold text-amber-800">
                        {deal.capacityKw} kW
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="text-xs font-semibold text-slate-700">
                        {translateSolarSpec(meta.connectionType, lang)} ·{' '}
                        {translateSolarSpec(meta.roofType, lang)}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span
                        className={`text-xs font-extrabold ${
                          isOverdue ? 'text-red-600' : 'text-amber-700'
                        }`}
                      >
                        {isOverdue
                          ? lang === 'hi'
                            ? `देरी (${meta.nextFollowUpDate})`
                            : `Overdue (${meta.nextFollowUpDate})`
                          : lang === 'hi'
                          ? 'आज देय'
                          : 'Due Today'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {deal.location}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="font-mono-tabular font-bold text-slate-900">
                        {formatInr(deal.amountInr)}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="font-semibold text-blue-700">
                        {translateEnum(deal.stage, lang)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {nextSt && (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() =>
                          void updateSalesStage(deal.id, nextSt, 'Field Officer', officer.name)
                        }
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                      >
                        <span>{translateEnum(nextSt, lang)}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => void updateSalesFollowUpDate(deal.id, getFutureDateKey(2))}
                      className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <CalendarClock className="w-3.5 h-3.5 text-amber-600" />
                      <span>{lang === 'hi' ? '+2 दिन बढ़ाएँ' : 'Snooze +2d'}</span>
                    </button>

                    {onQuickLogVisit && (
                      <button
                        type="button"
                        onClick={onQuickLogVisit}
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <span>{lang === 'hi' ? 'विज़िट दर्ज' : 'Log Visit'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Main 2-Column Split: Punch In/Out Console + Monthly Attendance Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Primary Punch-In / Punch-Out Console */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
          {/* Live Shift Status & GPS Telemetry Banner */}
          <div className="bg-slate-900 text-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              <div className="text-xs font-medium text-slate-400">{t.currentShiftStatus}</div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span
                  className={`text-xl font-display font-extrabold ${
                    dailyBadge === 'On Field' || dailyBadge === 'Present'
                      ? 'text-emerald-400'
                      : dailyBadge === 'Late'
                      ? 'text-amber-400'
                      : 'text-slate-300'
                  }`}
                >
                  {translateEnum(dailyBadge, lang)}
                </span>
                {activeLog && (
                  <span className="text-xs text-slate-300">
                    · {translateEnum(activeLog.shiftType, lang)} · {t.inAt}{' '}
                    {formatTimeShort(activeLog.checkInIso)}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">
                  {officer.lastLocationName} ({officer.lastLat.toFixed(4)}°N,{' '}
                  {officer.lastLng.toFixed(4)}°E)
                </span>
              </p>
              <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-amber-400/90 shrink-0" />
                <span>{getGpsStatusText(gpsState.mode, gpsState.reason, lang)}</span>
              </p>
            </div>

            <div className="sm:text-right border-t sm:border-t-0 border-slate-800 pt-3 sm:pt-0 shrink-0">
              <div className="text-xs font-medium text-slate-400">{t.liveShiftTimer}</div>
              <div className="font-mono-tabular text-3xl sm:text-4xl font-semibold text-amber-400 tracking-tight mt-0.5">
                {activeLog ? formatLiveTimer(activeLog.checkInIso, nowMs) : '00:00:00'}
              </div>
            </div>
          </div>

          {!activeLog ? (
            /* START WORK / PUNCH IN FORM */
            <form onSubmit={handlePunchIn} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  {lang === 'hi' ? '1. आज के काम का प्रकार चुनें' : '1. Choose Today’s Work Type'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {SHIFT_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setShiftType(type)}
                      className={`min-h-[48px] px-2.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-colors cursor-pointer text-center leading-snug ${
                        shiftType === type
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {translateEnum(type, lang)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="att-location"
                  className="block text-xs font-bold text-slate-700 mb-2"
                >
                  {lang === 'hi'
                    ? '2. प्रारंभ स्थान चुनें या ऑटो GPS उपयोग करें'
                    : '2. Quick-Tap Start Location (or Auto GPS)'}
                </label>
                <div className="grid grid-cols-2 gap-2 mb-2.5">
                  {QUICK_START_LOCATIONS.map((site) => {
                    const label = `${site.name}, ${site.town}`;
                    const selected = locationNote === label;
                    return (
                      <button
                        key={site.id}
                        type="button"
                        onClick={() => setLocationNote(label)}
                        className={`min-h-[48px] px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-colors cursor-pointer truncate ${
                          selected
                            ? 'bg-amber-50 border-amber-500 text-slate-950'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="block truncate font-bold">{site.name}</span>
                        <span className="block text-[11px] text-slate-500 truncate">{site.town}</span>
                      </button>
                    );
                  })}
                </div>
                <input
                  id="att-location"
                  type="text"
                  maxLength={140}
                  value={locationNote}
                  onChange={(e) => setLocationNote(e.target.value)}
                  placeholder={t.startLocationPlaceholder(
                    officer.lastLocationName || 'Lalganj HQ / Raebareli Dealers'
                  )}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                />
              </div>

              {/* Mandatory Live Camera Proof for Punch-In */}
              <LiveCameraCapture
                lang={lang}
                officerName={officer.name}
                lat={officer.lastLat}
                lng={officer.lastLng}
                locationLabel={locationNote.trim() || officer.lastLocationName || officer.territory}
                allowedTypes={['Selfie', 'Odometer']}
                defaultType="Selfie"
                value={punchInPhoto}
                onChange={setPunchInPhoto}
                titleEn="3. Mandatory Live Camera Photo (Selfie / Odometer)"
                titleHi="3. अनिवार्य लाइव कैमरा फोटो (सेल्फी / ओडोमीटर)"
                contextLabel="PUNCH-IN CAM"
              />

              <div>
                <label
                  htmlFor="att-proof"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  {t.verificationNoteLabel}
                </label>
                <input
                  id="att-proof"
                  type="text"
                  maxLength={160}
                  value={proofNote}
                  onChange={(e) => setProofNote(e.target.value)}
                  placeholder={t.verificationNotePlaceholder}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                />
              </div>

              <button
                type="submit"
                disabled={busyAction || gpsBusy || !punchInPhoto}
                className="w-full min-h-[56px] px-6 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-[0.98] text-slate-950 font-display font-extrabold text-base flex items-center justify-center gap-2.5 transition-transform cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
              >
                <LogIn className="w-5 h-5 shrink-0" />
                <span>
                  {gpsBusy
                    ? lang === 'hi'
                      ? 'जीपीएस लोकेशन कैप्चर हो रही है...'
                      : 'Capturing GPS Location...'
                    : busyAction
                    ? t.recordingCheckIn
                    : !punchInPhoto
                    ? lang === 'hi'
                      ? 'पहले लाइव फोटो लें → काम शुरू करें / पंच-इन'
                      : 'Capture Live Photo First → Start Work / Punch In'
                    : lang === 'hi'
                    ? 'काम शुरू करें / पंच-इन'
                    : 'Start Work / Punch In'}
                </span>
              </button>
            </form>
          ) : (
            /* ACTIVE SHIFT CONTROLS: QUICK LOG VISIT, MANDATORY PUNCH-OUT CAMERA, BREAK & PUNCH OUT */
            <div className="space-y-4">
              {onQuickLogVisit && (
                <button
                  type="button"
                  onClick={onQuickLogVisit}
                  className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-[0.98] text-slate-950 font-display font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition-transform cursor-pointer"
                >
                  <MapPin className="w-5 h-5 shrink-0" />
                  <span>{lang === 'hi' ? 'क्लाइंट विज़िट दर्ज करें' : 'Log Client Visit'}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              )}

              {/* Mandatory Live Camera Proof for Punch-Out */}
              <LiveCameraCapture
                lang={lang}
                officerName={officer.name}
                lat={officer.lastLat}
                lng={officer.lastLng}
                locationLabel={officer.lastLocationName || officer.territory}
                allowedTypes={['Odometer', 'Selfie']}
                defaultType="Odometer"
                value={punchOutPhoto}
                onChange={setPunchOutPhoto}
                titleEn="Punch-Out Live Camera Proof (Odometer / Selfie Required)"
                titleHi="पंच-आउट लाइव कैमरा फोटो (ओडोमीटर / सेल्फी अनिवार्य)"
                contextLabel="PUNCH-OUT CAM"
              />

              <div>
                <label
                  htmlFor="att-checkout-note"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  {t.checkoutNoteLabel}
                </label>
                <input
                  id="att-checkout-note"
                  type="text"
                  maxLength={140}
                  value={proofNote}
                  onChange={(e) => setProofNote(e.target.value)}
                  placeholder={t.checkoutNotePlaceholder}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={busyAction || gpsBusy}
                  onClick={() => void toggleBreakOfficer(activeLog.id, officer.id)}
                  className="min-h-[54px] px-5 py-3 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 active:scale-[0.98] text-slate-900 font-bold text-sm flex items-center justify-center gap-2 transition-transform cursor-pointer disabled:opacity-60"
                >
                  {activeLog.status === 'On Break' ? (
                    <>
                      <Play className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{t.resumeFieldShift}</span>
                    </>
                  ) : (
                    <>
                      <Coffee className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>{t.takeShortBreak}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={busyAction || gpsBusy || !punchOutPhoto}
                  onClick={() => void handlePunchOut()}
                  className="min-h-[54px] px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.98] text-white font-display font-bold text-sm flex items-center justify-center gap-2 transition-transform cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
                >
                  <LogOut className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    {gpsBusy
                      ? lang === 'hi'
                        ? 'जीपीएस कैप्चर...'
                        : 'Capturing GPS...'
                      : busyAction
                      ? t.savingCheckOut
                      : !punchOutPhoto
                      ? lang === 'hi'
                        ? 'फोटो लें → पंच-आउट'
                        : 'Photo Required → Punch Out'
                      : lang === 'hi'
                      ? 'काम समाप्त करें / पंच-आउट'
                      : 'End Work / Punch Out'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Monthly Attendance Summary Calendar */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-amber-600 shrink-0" />
              <h3 className="font-display text-base font-bold text-slate-900">
                {lang === 'hi' ? 'मासिक उपस्थिति कैलेंडर' : 'Monthly Attendance Calendar'}
              </h3>
            </div>
            <span className="text-xs font-semibold text-slate-500">{monthLabel}</span>
          </div>

          {/* 4-Status Summary Strip */}
          <div className="grid grid-cols-4 gap-2 text-center border-y border-slate-200 py-3">
            <div>
              <div className="font-mono-tabular text-lg font-extrabold text-emerald-700">
                {monthlySummary.present + monthlySummary.onField}
              </div>
              <div className="text-[11px] font-medium text-slate-500">
                {translateEnum('Present', lang)}
              </div>
            </div>
            <div>
              <div className="font-mono-tabular text-lg font-extrabold text-blue-700">
                {monthlySummary.onField}
              </div>
              <div className="text-[11px] font-medium text-slate-500">
                {translateEnum('On Field', lang)}
              </div>
            </div>
            <div>
              <div className="font-mono-tabular text-lg font-extrabold text-amber-600">
                {monthlySummary.late}
              </div>
              <div className="text-[11px] font-medium text-slate-500">
                {translateEnum('Late', lang)}
              </div>
            </div>
            <div>
              <div className="font-mono-tabular text-lg font-extrabold text-red-600">
                {monthlySummary.absent}
              </div>
              <div className="text-[11px] font-medium text-slate-500">
                {translateEnum('Absent', lang)}
              </div>
            </div>
          </div>

          {/* Compact 7-Column Month Grid */}
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {monthlyCells.map((cell) => {
              const style =
                cell.status === 'On Field'
                  ? 'bg-blue-600 text-white font-bold'
                  : cell.status === 'Present'
                  ? 'bg-emerald-100 text-emerald-900 font-semibold'
                  : cell.status === 'Late'
                  ? 'bg-amber-100 text-amber-900 font-semibold'
                  : cell.status === 'Absent'
                  ? 'bg-red-100 text-red-800 font-semibold'
                  : cell.status === 'Weekend'
                  ? 'bg-slate-100 text-slate-400'
                  : cell.status === 'Unlogged'
                  ? 'bg-slate-50 text-slate-400'
                  : 'bg-slate-50 text-slate-300';
              return (
                <div
                  key={cell.dateKey}
                  title={`${cell.dateKey}: ${cell.status}`}
                  className={`h-8 rounded-lg flex items-center justify-center font-mono-tabular text-xs ${style}`}
                >
                  {cell.day}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1 border-t border-slate-200">
            <span className="inline-flex items-center gap-1">
              <Compass className="w-3.5 h-3.5 text-amber-600" />
              {t.cumulativeHours}:{' '}
              <strong className="font-mono-tabular text-slate-900">
                {formatDurationMinutes(totalLoggedMinutes)}
              </strong>
            </span>
            <span className="font-mono-tabular">
              {officer.lastLat.toFixed(3)}°N, {officer.lastLng.toFixed(3)}°E
            </span>
          </div>
        </div>
      </div>

      {/* Attendance Log History */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-slate-900">
            {t.dailyAttendanceHistory}
          </h3>
          <span className="text-xs font-mono-tabular text-slate-500">
            {t.entriesCount(officerLogs.length)}
          </span>
        </div>

        {officerLogs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {t.noAttendanceYet(officer.name)}
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {officerLogs.map((log) => {
              const liveMins =
                log.status === 'Checked Out'
                  ? log.durationMinutes
                  : Math.max(0, Math.round((nowMs - Date.parse(log.checkInIso)) / 60000));
              const logPhotos = photoProofs.filter((p) => p.recordId === log.id);
              const isPendingSync = pendingSyncRecordIds.has(log.id);

              return (
                <div
                  key={log.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {logPhotos.length > 0 && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {logPhotos.slice(0, 2).map((ph) => (
                          <img
                            key={ph.id}
                            src={ph.dataUrl}
                            alt={`${ph.proofType} proof`}
                            className="w-12 h-12 rounded-lg object-cover border border-slate-200 bg-slate-900"
                          />
                        ))}
                      </div>
                    )}
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-semibold text-sm text-slate-900">
                          {translateEnum(log.shiftType, lang)}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="font-mono-tabular text-xs text-slate-600">
                          {log.dateKey}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="font-mono-tabular text-xs text-slate-700">
                          {formatTimeShort(log.checkInIso)}
                          {log.checkOutIso
                            ? ` → ${formatTimeShort(log.checkOutIso)}`
                            : ` → ${t.activeShiftTag}`}
                        </span>
                        {isPendingSync && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                            <CloudOff className="w-3 h-3" />
                            {lang === 'hi' ? 'ऑफलाइन · सिंक लंबित' : 'Offline · Pending Sync'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 truncate">
                        {log.locationNote}
                        {log.proofNote ? ` · ${log.proofNote}` : ''}
                      </p>
                      {log.employerNote && (
                        <p className="text-xs text-amber-800 font-medium">
                          {t.employerNotePrefix} {log.employerNote}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center sm:flex-col sm:items-end justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-3 text-xs font-semibold">
                      <span className="font-mono-tabular text-slate-800 inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {formatDurationMinutes(liveMins)}
                      </span>
                      <span
                        className={
                          log.status === 'Checked In'
                            ? 'text-emerald-700'
                            : log.status === 'On Break' || log.status === 'Late'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                        }
                      >
                        {translateEnum(log.status, lang)}
                      </span>
                    </div>

                    <div className="inline-flex items-center gap-1 text-xs font-semibold">
                      {log.approvalStatus === 'Approved' ? (
                        <span className="text-emerald-700 inline-flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {translateEnum('Approved', lang)}
                        </span>
                      ) : log.approvalStatus === 'Flagged' ? (
                        <span className="text-red-600 inline-flex items-center gap-1">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          {translateEnum('Flagged', lang)}
                        </span>
                      ) : (
                        <span className="text-amber-700 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {t.pendingReview}
                        </span>
                      )}
                    </div>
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
