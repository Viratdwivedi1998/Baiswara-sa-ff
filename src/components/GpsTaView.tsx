import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Compass,
  MapPin,
  Navigation,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useAgency } from '../context/AgencyContext';
import {
  BAISWARA_SITES,
  calculateHaversineKm,
  formatInrExact,
  getTodayDateKey,
} from '../data/demoData';
import { translateEnum } from '../i18n/translations';
import { captureSafeGps, getGpsStatusText, GpsFallbackReason, GpsMode } from '../utils/gps';
import { RouteStop, SolarRouteMap } from './SolarRouteMap';

const MIN_DISTANCE_KM_FOR_TA = 2.0;
const GPS_STOPS_STORAGE_KEY = 'bsa_gps_stops_v2';

function makeDefaultStartStops(): RouteStop[] {
  return [];
}

function loadOfficerStops(officerId: string): RouteStop[] {
  if (!officerId) return makeDefaultStartStops();
  try {
    const raw = localStorage.getItem(GPS_STOPS_STORAGE_KEY);
    if (raw) {
      const map = JSON.parse(raw) as Record<string, RouteStop[]>;
      const list = map[officerId];
      if (Array.isArray(list) && list.length > 0) {
        return list;
      }
    }
  } catch {
    // ignore storage errors
  }
  return makeDefaultStartStops();
}

function saveOfficerStops(officerId: string, stops: RouteStop[]) {
  if (!officerId) return;
  try {
    const raw = localStorage.getItem(GPS_STOPS_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, RouteStop[]>) : {};
    map[officerId] = stops;
    localStorage.setItem(GPS_STOPS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export const GpsTaView: React.FC = () => {
  const {
    officers,
    selectedOfficerId,
    config,
    taClaims,
    salesRecords,
    updateOfficerTracking,
    submitTaClaim,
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

  const [stops, setStops] = useState<RouteStop[]>(() =>
    loadOfficerStops(officer?.id ?? '')
  );

  useEffect(() => {
    if (officer?.id) {
      setStops(loadOfficerStops(officer.id));
    }
  }, [officer?.id]);

  useEffect(() => {
    if (officer?.id) {
      saveOfficerStops(officer.id, stops);
    }
  }, [officer?.id, stops]);

  const [selectedSiteId, setSelectedSiteId] = useState<string>(BAISWARA_SITES[1].id);
  const [routeTitle, setRouteTitle] = useState<string>('');
  const [manualDistanceOverride, setManualDistanceOverride] = useState<string>('');
  const [ratePerKmInput, setRatePerKmInput] = useState<string>(String(config.taRatePerKm));
  const [dailyAllowanceInput, setDailyAllowanceInput] = useState<string>(
    String(config.dailyAllowanceDefault)
  );
  const [tollOtherInput, setTollOtherInput] = useState<string>('0');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsState, setGpsState] = useState<{ mode: GpsMode; reason: GpsFallbackReason }>({
    mode: 'simulated',
    reason: 'unsupported',
  });
  const [claimConfirmMsg, setClaimConfirmMsg] = useState<string | null>(null);
  const confirmTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setRatePerKmInput(String(config.taRatePerKm));
    setDailyAllowanceInput(String(config.dailyAllowanceDefault));
  }, [config.taRatePerKm, config.dailyAllowanceDefault]);

  useEffect(() => {
    return () => {
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
    };
  }, []);

  const todayKey = getTodayDateKey();

  const officerClaims = useMemo(
    () => taClaims.filter((c) => c.officerId === officer?.id),
    [taClaims, officer?.id]
  );

  const todayClientVisitsCount = useMemo(
    () =>
      salesRecords.filter(
        (s) => s.officerId === officer?.id && s.dateKey === todayKey
      ).length,
    [salesRecords, officer?.id, todayKey]
  );

  const autoDistanceKm = useMemo(() => {
    if (stops.length < 2) return 0;
    let total = 0;
    for (let i = 1; i < stops.length; i += 1) {
      total += calculateHaversineKm(
        stops[i - 1].lat,
        stops[i - 1].lng,
        stops[i].lat,
        stops[i].lng
      );
    }
    return Math.round(total * 10) / 10;
  }, [stops]);

  const effectiveDistanceKm = useMemo(() => {
    const parsed = parseFloat(manualDistanceOverride);
    if (manualDistanceOverride.trim() !== '' && Number.isFinite(parsed) && parsed >= 0) {
      return Math.round(parsed * 10) / 10;
    }
    return autoDistanceKm;
  }, [manualDistanceOverride, autoDistanceKm]);

  const verifiedClientVisits = stops.length + todayClientVisitsCount;

  // STRICT ANTI-FRAUD TA RULE:
  // TA = ₹0 if distance < 2 km OR no verified client site visit GPS check-in is logged
  const meetsDistanceRule = effectiveDistanceKm >= MIN_DISTANCE_KM_FOR_TA;
  const meetsVisitRule = verifiedClientVisits >= 1;
  const isTaEligible = meetsDistanceRule && meetsVisitRule;

  const rateNum = Math.max(0.5, parseFloat(ratePerKmInput) || config.taRatePerKm);
  const dailyNum = Math.max(0, parseFloat(dailyAllowanceInput) || 0);
  const tollNum = Math.max(0, parseFloat(tollOtherInput) || 0);

  const travelAmount = isTaEligible
    ? Math.round(effectiveDistanceKm * rateNum * 100) / 100
    : 0;
  const effectiveDaily = isTaEligible ? dailyNum : 0;
  const effectiveToll = isTaEligible ? tollNum : 0;
  const totalTaAmount = isTaEligible
    ? Math.round((travelAmount + effectiveDaily + effectiveToll) * 100) / 100
    : 0;

  if (!officer) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs font-medium text-slate-500">
              {lang === 'hi' ? 'फील्ड स्टाफ' : 'Field Staff'}
            </div>
            <div className="font-mono-tabular text-2xl font-extrabold text-slate-900 mt-1">0</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs font-medium text-slate-500">
              {lang === 'hi' ? 'तय दूरी' : 'GPS Distance'}
            </div>
            <div className="font-mono-tabular text-2xl font-extrabold text-slate-900 mt-1">0.0 km</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs font-medium text-slate-500">
              {lang === 'hi' ? 'यात्रा भत्ता (TA)' : 'Claimable TA'}
            </div>
            <div className="font-mono-tabular text-2xl font-extrabold text-slate-900 mt-1">₹0.00</div>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <div className="space-y-1.5">
            <h3 className="font-display text-lg font-bold text-slate-900">
              {lang === 'hi' ? 'अभी कोई फील्ड अधिकारी नहीं जोड़ा गया है' : 'No field officers added yet'}
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {t.noOfficerSelectedGps}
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
          </button>
        </div>
      </div>
    );
  }

  const handleToggleTracking = async () => {
    if (busyAction) return;
    const nextTracking = !officer.trackingActive;
    const latestStop = stops[stops.length - 1];
    await updateOfficerTracking({
      officerId: officer.id,
      trackingActive: nextTracking,
      lastLat: latestStop?.lat ?? officer.lastLat,
      lastLng: latestStop?.lng ?? officer.lastLng,
      lastLocationName: latestStop?.name ?? officer.lastLocationName,
    });
    showToast(
      lang === 'hi'
        ? nextTracking
          ? `${officer.name} के लिए लाइव जीपीएस ट्रैकिंग शुरू हो गई।`
          : `${officer.name} के लिए जीपीएस ट्रैकिंग रोकी गई।`
        : nextTracking
        ? `Live GPS tracking enabled for ${officer.name}.`
        : `GPS tracking paused for ${officer.name}.`,
      'info'
    );
  };

  const handleAddPlannedSiteStop = async (siteIdToUse?: string) => {
    if (busyAction) return;
    const targetId = siteIdToUse || selectedSiteId;
    const site = BAISWARA_SITES.find((s) => s.id === targetId);
    if (!site) return;

    const newStop: RouteStop = {
      id: `stop_${Date.now()}`,
      name: `${site.name}, ${site.town}`,
      lat: site.lat,
      lng: site.lng,
      timeLabel: new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }),
    };
    const nextStops = [...stops, newStop].slice(0, 15);
    setStops(nextStops);

    await updateOfficerTracking({
      officerId: officer.id,
      trackingActive: true,
      lastLat: site.lat,
      lastLng: site.lng,
      lastLocationName: newStop.name,
    });
    showToast(
      lang === 'hi'
        ? `सत्यापित क्लाइंट साइट स्टॉप दर्ज: ${site.name}`
        : `Verified client site GPS stop logged at ${site.name}.`
    );
  };

  const handleSimulateMovement = async () => {
    if (busyAction || gpsLoading) return;
    setGpsState({ mode: 'simulated', reason: 'unsupported' });
    const nextSite = BAISWARA_SITES[stops.length % BAISWARA_SITES.length];
    setSelectedSiteId(nextSite.id);
    await handleAddPlannedSiteStop(nextSite.id);
  };

  const handleCaptureBrowserGps = async () => {
    if (gpsLoading || busyAction) return;
    setGpsLoading(true);
    const res = await captureSafeGps(officer.lastLat, officer.lastLng);
    setGpsState({ mode: res.mode, reason: res.reason });

    if (res.mode === 'live') {
      const label = `Verified Client GPS (${res.lat.toFixed(4)}, ${res.lng.toFixed(4)})`;
      const newStop: RouteStop = {
        id: `gps_${Date.now()}`,
        name: label,
        lat: res.lat,
        lng: res.lng,
        timeLabel: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        }),
      };
      setStops((prev) => [...prev, newStop].slice(0, 15));
      await updateOfficerTracking({
        officerId: officer.id,
        trackingActive: true,
        lastLat: res.lat,
        lastLng: res.lng,
        lastLocationName: label,
      });
      showToast(
        lang === 'hi'
          ? 'लाइव डिवाइस जीपीएस निर्देशांक कैप्चर हो गए!'
          : 'Live device GPS coordinates captured and synced!'
      );
      setGpsLoading(false);
    } else {
      setGpsLoading(false);
      await handleSimulateMovement();
      showToast(getGpsStatusText(res.mode, res.reason, lang), 'info');
    }
  };

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyAction) return;

    if (!isTaEligible) {
      showToast(
        lang === 'hi'
          ? 'एंटी-फ्रॉड नियम: कम से कम 2 km दूरी और 1 सत्यापित क्लाइंट साइट विज़िट आवश्यक है (वर्तमान TA: ₹0)।'
          : 'Anti-Fraud TA Policy: TA is ₹0 until ≥ 2 km distance AND at least 1 verified client site GPS visit are logged.',
        'error'
      );
      return;
    }

    const lastStop = stops[stops.length - 1];
    const autoTitle =
      stops.length >= 2
        ? `${stops[0].name.split(',')[0]} → ${lastStop.name.split(',')[0]}`
        : `${officer.territory} Solar Field Visit`;

    const saved = await submitTaClaim({
      officerId: officer.id,
      routeTitle: routeTitle.trim() || autoTitle,
      stopsCount: Math.max(1, stops.length),
      distanceKm: effectiveDistanceKm,
      ratePerKm: rateNum,
      dailyAllowance: effectiveDaily,
      tollOtherAmount: effectiveToll,
      waypointsSummary:
        stops.length > 0 ? stops.map((s) => s.name.split(',')[0]).join(' → ') : officer.territory,
      lastLat: lastStop?.lat ?? officer.lastLat,
      lastLng: lastStop?.lng ?? officer.lastLng,
    });

    if (saved) {
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
      setClaimConfirmMsg(
        lang === 'hi'
          ? `दैनिक TA दावा (${formatInrExact(totalTaAmount)}) सफलतापूर्वक सबमिट हो गया! एडमिन स्वीकृति के लिए भेजा गया।`
          : `Daily TA Claim (${formatInrExact(totalTaAmount)}) submitted! Sent to Admin for quick approval.`
      );
      confirmTimerRef.current = window.setTimeout(() => {
        setClaimConfirmMsg(null);
        confirmTimerRef.current = null;
      }, 5500);
      setRouteTitle('');
      setManualDistanceOverride('');
      setTollOtherInput('0');
    }
  };

  const resetCurrentRoute = () => {
    setStops(makeDefaultStartStops());
    setManualDistanceOverride('');
  };

  return (
    <div className="space-y-6">
      {/* Header & 48px GPS Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
            {t.gpsTitle}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {officer.name} · {t.currentGps}:{' '}
            <span className="font-mono-tabular">
              {officer.lastLat.toFixed(4)}°N, {officer.lastLng.toFixed(4)}°E
            </span>
          </p>
          <p className="text-xs text-slate-600 mt-1 inline-flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>{getGpsStatusText(gpsState.mode, gpsState.reason, lang)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyAction || gpsLoading}
            onClick={() => void handleSimulateMovement()}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-[0.98] text-slate-950 font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 transition-transform cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Navigation className="w-4 h-4 shrink-0" />
            <span>{lang === 'hi' ? 'जीपीएस मूवमेंट सिमुलेट करें' : 'Simulate GPS Movement'}</span>
          </button>

          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleToggleTracking()}
            className={`min-h-[48px] px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              officer.trackingActive
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300'
            }`}
          >
            <span>{officer.trackingActive ? t.liveGpsActive : t.enableGpsTracking}</span>
          </button>
        </div>
      </div>

      {/* Inline Green Checkmark Confirmation Card */}
      {claimConfirmMsg && (
        <div
          role="status"
          className="animate-confirm-in bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3 text-emerald-900"
        >
          <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
          <span className="text-sm font-bold">{claimConfirmMsg}</span>
        </div>
      )}

      {/* Interactive Route Map + Anti-Fraud TA Calculator Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Map + Stop Logger */}
        <div className="lg:col-span-7 space-y-4">
          <SolarRouteMap
            mode="single-route"
            stops={stops}
            onSelectSite={(site) => {
              const matched = BAISWARA_SITES.find((s) => site.name.startsWith(s.name));
              if (matched) setSelectedSiteId(matched.id);
            }}
          />

          {/* Stop Controls Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-slate-900">
                {t.logVisitedStopTitle}
              </h3>
              <button
                type="button"
                onClick={resetCurrentRoute}
                className="min-h-[38px] px-2.5 text-xs font-semibold text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.resetStops}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <select
                aria-label={t.logVisitedStopTitle}
                value={selectedSiteId}
                onChange={(e) => setSelectedSiteId(e.target.value)}
                className="flex-1 min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                {BAISWARA_SITES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.town}) — {s.type}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleAddPlannedSiteStop()}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.98] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-transform cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                {t.logStop}
              </button>
              <button
                type="button"
                disabled={gpsLoading || busyAction}
                onClick={() => void handleCaptureBrowserGps()}
                className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Compass className="w-4 h-4 text-amber-600" />
                {gpsLoading ? t.locating : t.gpsPing}
              </button>
            </div>

            {/* Numbered Stop Trail */}
            <div className="border-t border-slate-200 pt-3 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>{t.activeWaypoints(stops.length)}</span>
                <span className="font-mono-tabular font-semibold text-slate-900">
                  {t.autoDistance} {autoDistanceKm.toFixed(1)} km
                </span>
              </div>
              <div className="space-y-1.5 max-h-44 overflow-y-auto thin-scrollbar pr-1">
                {stops.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3 text-center">
                    {lang === 'hi'
                      ? 'अभी कोई जीपीएस स्टॉप दर्ज नहीं है — यात्रा शुरू करने के लिए ऊपर स्टॉप जोड़ें या GPS पिंग दबाएँ।'
                      : 'No GPS stops logged yet — add a stop or tap GPS Ping above to record travel.'}
                  </p>
                ) : (
                  stops.map((st, idx) => (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-slate-100 last:border-b-0"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 h-5 rounded-full bg-slate-900 text-amber-400 font-mono-tabular text-[11px] font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-medium text-slate-800 truncate">{st.name}</span>
                      </div>
                      <span className="font-mono-tabular text-slate-500 shrink-0">
                        {st.timeLabel || `${st.lat.toFixed(2)}, ${st.lng.toFixed(2)}`}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Anti-Fraud Smart TA Calculator */}
        <form
          onSubmit={handleSubmitClaim}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-amber-600 shrink-0" />
            <h3 className="font-display text-base font-bold text-slate-900">
              {t.taCalculatorTitle}
            </h3>
          </div>

          {/* Anti-Fraud Eligibility Gate Panel */}
          <div
            className={`rounded-xl p-3.5 border text-xs space-y-2 ${
              isTaEligible
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <div className="flex items-center gap-2 font-bold">
              {isTaEligible ? (
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              )}
              <span>
                {isTaEligible
                  ? lang === 'hi'
                    ? 'सत्यापित फील्ड मूवमेंट — TA दावा पात्र है'
                    : 'Verified Field Movement — Eligible for TA Claim'
                  : lang === 'hi'
                  ? 'एंटी-फ्रॉड नियम: TA स्वतः ₹0.00 सेट है'
                  : 'Anti-Fraud TA Policy: Automatically Set to ₹0.00'}
              </span>
            </div>

            <div className="space-y-1 pl-6">
              <div className="flex items-center justify-between">
                <span>
                  {lang === 'hi' ? 'न्यूनतम दूरी ≥ 2.0 km' : 'Minimum Distance ≥ 2.0 km'}
                </span>
                <span className="font-mono-tabular font-bold inline-flex items-center gap-1">
                  {effectiveDistanceKm.toFixed(1)} km{' '}
                  {meetsDistanceRule ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                  ) : (
                    <span>✗</span>
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>
                  {lang === 'hi'
                    ? 'सत्यापित क्लाइंट साइट GPS विज़िट ≥ 1'
                    : 'Verified Client Site GPS Visit ≥ 1'}
                </span>
                <span className="font-mono-tabular font-bold inline-flex items-center gap-1">
                  {verifiedClientVisits}{' '}
                  {meetsVisitRule ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                  ) : (
                    <span>✗</span>
                  )}
                </span>
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="ta-route-title"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              {t.routeDescription}
            </label>
            <input
              id="ta-route-title"
              type="text"
              maxLength={120}
              value={routeTitle}
              onChange={(e) => setRouteTitle(e.target.value)}
              placeholder={t.routeDescPlaceholder}
              className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ta-dist"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                {t.distanceKmLabel}
              </label>
              <input
                id="ta-dist"
                type="number"
                step="0.1"
                min="0"
                max="2000"
                value={manualDistanceOverride}
                onChange={(e) => setManualDistanceOverride(e.target.value)}
                placeholder={t.autoPlaceholder(autoDistanceKm.toFixed(1))}
                className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-slate-300 font-mono-tabular text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label
                htmlFor="ta-rate"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                {t.ratePerKmLabel} (2W)
              </label>
              <input
                id="ta-rate"
                type="number"
                step="0.25"
                min="0.5"
                max="50"
                value={ratePerKmInput}
                onChange={(e) => setRatePerKmInput(e.target.value)}
                className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-slate-300 font-mono-tabular text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ta-daily"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                {t.dailyMealDaLabel}
              </label>
              <input
                id="ta-daily"
                type="number"
                min="0"
                max="10000"
                value={dailyAllowanceInput}
                onChange={(e) => setDailyAllowanceInput(e.target.value)}
                className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-slate-300 font-mono-tabular text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label
                htmlFor="ta-toll"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                {t.tollParkingLabel}
              </label>
              <input
                id="ta-toll"
                type="number"
                min="0"
                max="20000"
                value={tollOtherInput}
                onChange={(e) => setTollOtherInput(e.target.value)}
                className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-slate-300 font-mono-tabular text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* Transparent Breakdown */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-sm">
            <div className="flex items-center justify-between gap-2 text-slate-600">
              <span>{t.fuelKmRow(effectiveDistanceKm.toFixed(1), rateNum.toFixed(2))}</span>
              <span className="font-mono-tabular font-semibold text-slate-900 shrink-0">
                {formatInrExact(travelAmount)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-slate-600">
              <span>{t.dailyAllowanceRow}</span>
              <span className="font-mono-tabular font-semibold text-slate-900 shrink-0">
                {formatInrExact(effectiveDaily)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-slate-600">
              <span>{t.tollMiscRow}</span>
              <span className="font-mono-tabular font-semibold text-slate-900 shrink-0">
                {formatInrExact(effectiveToll)}
              </span>
            </div>
            <div className="border-t border-slate-200 pt-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-900">{t.totalClaimableTa}</span>
              <span
                className={`font-mono-tabular text-xl font-extrabold shrink-0 ${
                  isTaEligible ? 'text-amber-700' : 'text-red-600'
                }`}
              >
                {formatInrExact(totalTaAmount)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={busyAction || !isTaEligible}
            className="w-full min-h-[54px] px-5 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-[0.98] text-slate-950 font-display font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition-transform cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4 shrink-0" />
            <span>
              {busyAction
                ? t.submittingClaim
                : !isTaEligible
                ? lang === 'hi'
                  ? 'अपात्र (₹0 — पहले 2 km + साइट विज़िट दर्ज करें)'
                  : 'Ineligible (₹0 — Log ≥ 2 km & Site Visit First)'
                : lang === 'hi'
                ? 'दैनिक TA दावा सबमिट करें'
                : 'Submit Daily TA Claim'}
            </span>
          </button>
        </form>
      </div>

      {/* Officer TA Claim History */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-slate-900">
            {t.submittedTaClaimsTitle}
          </h3>
          <span className="text-xs font-mono-tabular text-slate-500">
            {t.claimsCount(officerClaims.length)}
          </span>
        </div>

        {officerClaims.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {t.noTaClaimsYet(officer.name)}
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {officerClaims.map((claim) => (
              <div
                key={claim.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-semibold text-sm text-slate-900">
                      {claim.routeTitle}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="font-mono-tabular text-xs text-slate-600">
                      {claim.dateKey}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 flex items-center gap-1 truncate">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate font-mono-tabular">
                      {claim.stopsCount} {t.stopsWord} · {claim.distanceKm.toFixed(1)} km @ ₹
                      {claim.ratePerKm.toFixed(2)}/km + DA ₹{claim.dailyAllowance}
                      {claim.tollOtherAmount > 0 ? ` + Toll ₹${claim.tollOtherAmount}` : ''}
                    </span>
                  </p>
                  {claim.employerNote && (
                    <p className="text-xs text-amber-800 font-medium">
                      {t.employerRemarkPrefix} {claim.employerNote}
                    </p>
                  )}
                </div>

                <div className="flex items-center sm:flex-col sm:items-end justify-between gap-1 shrink-0">
                  <span className="font-mono-tabular text-base font-bold text-slate-900">
                    {formatInrExact(claim.totalTaAmount)}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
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
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
