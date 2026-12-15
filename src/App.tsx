import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  Languages,
  LayoutDashboard,
  LogOut,
  MapPin,
  RefreshCw,
  RotateCcw,
  Shield,
  TrendingUp,
  Upload,
  User,
  UserCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { AgencyProvider, useAgency } from './context/AgencyContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BrandLogo } from './components/BrandLogo';
import { LoginSplash } from './components/LoginSplash';
import { AttendanceView } from './components/AttendanceView';
import { GpsTaView } from './components/GpsTaView';
import { SalesView } from './components/SalesView';
import { ProfileView } from './components/ProfileView';
import { EmployerDashboard } from './components/EmployerDashboard';
import { OfficerTab } from './types';
import { translateEnum } from './i18n/translations';

const WorkspaceShell: React.FC = () => {
  const {
    user,
    authReady,
    isLocalPreview,
    loadingData,
    busyAction,
    signInGoogle,
    signOutWorkspace,
    role,
    setRole,
    lang,
    t,
    setLang,
    officers,
    selectedOfficerId,
    setSelectedOfficerId,
    attendanceLogs,
    taClaims,
    isOnline,
    isBrowserOnline,
    simulatedOffline,
    toggleSimulatedOffline,
    offlineQueue,
    isSyncingOffline,
    lastSyncedAtIso,
    syncOfflineQueue,
    resetDemoData,
    customLogoUrl,
    setCustomLogoUrl,
    showToast,
    dismissToast,
    toast,
  } = useAgency();

  const [officerTab, setOfficerTabState] = useState<OfficerTab>(() => {
    try {
      const saved = localStorage.getItem('bsa_officer_tab_v1');
      if (saved === 'attendance' || saved === 'sales' || saved === 'gps_ta' || saved === 'profile') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'attendance';
  });

  const setOfficerTab = (next: OfficerTab) => {
    setOfficerTabState(next);
    try {
      localStorage.setItem('bsa_officer_tab_v1', next);
    } catch {
      // ignore
    }
  };

  const [confirmReset, setConfirmReset] = useState(false);
  const [syncMenuOpen, setSyncMenuOpen] = useState(false);
  const mobileLogoInputRef = useRef<HTMLInputElement | null>(null);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-9 h-9 border-2 border-slate-300 border-t-amber-500 rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-600">{t.initializing}</p>
        </div>
      </div>
    );
  }

  if (!user && !isLocalPreview) {
    return <LoginSplash />;
  }

  const pendingEmployerCount =
    attendanceLogs.filter((l) => l.approvalStatus === 'Pending').length +
    taClaims.filter((c) => c.status === 'Pending').length;

  const handleConfirmReset = async () => {
    setConfirmReset(false);
    await resetDemoData();
  };

  const handleMobileLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast(
        lang === 'hi'
          ? 'कृपया मान्य इमेज फ़ाइल (PNG, JPG, SVG, WebP) चुनें।'
          : 'Please select a valid image file (PNG, JPG, SVG, or WebP).',
        'error'
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result) {
        setCustomLogoUrl(result);
        showToast(
          lang === 'hi'
            ? 'कंपनी लोगो सफलतापूर्वक अपडेट हो गया।'
            : 'Company logo updated across header, sidebar, and splash screen.'
        );
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* DESKTOP SIDEBAR (>= lg) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-slate-900 text-white border-r border-slate-800 z-30">
        <div className="p-5 border-b border-slate-800 space-y-3">
          <BrandLogo variant="sidebar" showUploadControl />
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
          <div className="px-3 pb-1 text-xs font-semibold text-slate-400">
            {t.fieldOfficerInterfaces}
          </div>
          {(
            [
              { id: 'attendance', label: t.navAttendance, icon: Clock },
              { id: 'sales', label: t.navSales, icon: TrendingUp },
              { id: 'gps_ta', label: t.navGpsTa, icon: MapPin },
              { id: 'profile', label: t.navEmployerShort, icon: User },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = role === 'officer' && officerTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setRole('officer');
                  setOfficerTab(item.id);
                }}
                className={`w-full min-h-[44px] px-3 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          <div className="px-3 pt-5 pb-1 text-xs font-semibold text-slate-400">
            {t.employerLiveCommand}
          </div>
          <button
            type="button"
            onClick={() => setRole('employer')}
            className={`w-full min-h-[44px] px-3 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              role === 'employer'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <span className="inline-flex items-center gap-3 min-w-0">
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              <span className="truncate">{t.employerDashboard}</span>
            </span>
            {pendingEmployerCount > 0 && (
              <span
                className={`font-mono-tabular text-xs font-bold px-1.5 py-0.5 rounded shrink-0 ${
                  role === 'employer'
                    ? 'bg-slate-950 text-amber-400'
                    : 'bg-slate-800 text-amber-400'
                }`}
              >
                {pendingEmployerCount}
              </span>
            )}
          </button>
        </nav>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-slate-800 space-y-2.5">
          <div className="text-xs text-slate-400 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 truncate">
              <Cloud className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">
                {user ? user.email || t.cloudSynced : t.localPreview}
              </span>
            </span>
          </div>

          {!user && (
            <button
              type="button"
              disabled={busyAction}
              onClick={() => void signInGoogle()}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-semibold cursor-pointer"
            >
              {t.connectCloudSync}
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busyAction}
              onClick={() => setConfirmReset(true)}
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.resetDemo}</span>
            </button>
            <button
              type="button"
              onClick={() => void signOutWorkspace()}
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.signOut}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT SHELL */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* TOP STICKY HEADER */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-3">
            {/* Brand Logo (Mobile) / Breadcrumb (Desktop) */}
            <div className="flex items-center gap-2 min-w-0">
              <div className="lg:hidden min-w-0">
                <BrandLogo variant="header" />
              </div>
              <div className="hidden lg:block text-sm font-semibold text-slate-600 whitespace-nowrap truncate">
                <span className="font-display font-extrabold text-slate-900">Baiswara S.A. FF</span>
                <span className="text-slate-300 mx-1.5">/</span>
                <span className="text-slate-700">
                  {role === 'employer'
                    ? t.employerDashboard
                    : officerTab === 'attendance'
                    ? t.navAttendance
                    : officerTab === 'sales'
                    ? t.navSales
                    : officerTab === 'gps_ta'
                    ? t.navGpsTa
                    : t.navEmployerShort}
                </span>
              </div>
            </div>

            {/* Right Zone: Online/Offline Sync Status Badge + EN/हिंदी Toggle + Role Switcher */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Online / Offline Sync Status Indicator Badge + Control Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setSyncMenuOpen((v) => !v)}
                  aria-expanded={syncMenuOpen}
                  aria-label="Online / Offline Sync Status"
                  className={`min-h-[34px] px-2 sm:px-2.5 py-1 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    isSyncingOffline
                      ? 'bg-blue-50 border-blue-200 text-blue-800'
                      : !isOnline
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100/70'
                  }`}
                >
                  {isSyncingOffline ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : !isOnline ? (
                    <WifiOff className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  ) : (
                    <Wifi className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  )}
                  <span className="hidden md:inline">
                    {isSyncingOffline
                      ? lang === 'hi'
                        ? 'सिंक हो रहा है...'
                        : 'Syncing...'
                      : !isOnline
                      ? lang === 'hi'
                        ? 'ऑफलाइन'
                        : 'Offline'
                      : lang === 'hi'
                      ? 'ऑनलाइन · सिंक्ड'
                      : 'Online · Synced'}
                  </span>
                  {offlineQueue.length > 0 && (
                    <span className="font-mono-tabular text-[11px] font-extrabold px-1.5 py-0.2 rounded-md bg-slate-900 text-amber-400">
                      {offlineQueue.length}
                    </span>
                  )}
                </button>

                {syncMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setSyncMenuOpen(false)}
                      aria-hidden="true"
                    />
                    <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 z-50 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                            {isOnline ? (
                              <Wifi className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <WifiOff className="w-4 h-4 text-amber-600" />
                            )}
                            <span>
                              {isOnline
                                ? lang === 'hi'
                                  ? 'ऑनलाइन · ऑटो-सिंक सक्रिय'
                                  : 'Online · Auto-Sync Active'
                                : lang === 'hi'
                                ? 'ऑफलाइन मोड सक्रिय'
                                : 'Offline Mode Active'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                            {isOnline
                              ? lang === 'hi'
                                ? 'सभी फ़ील्ड लॉग सीधे एडमिन डैशबोर्ड पर सिंक हो रहे हैं।'
                                : 'Field punches, visits & GPS logs sync live to Admin Dashboard.'
                              : lang === 'hi'
                              ? 'लॉग लोकल स्टोरेज में सुरक्षित हैं और इंटरनेट आने पर अपने-आप सिंक होंगे।'
                              : 'Logs save safely to device storage and auto-sync when internet returns.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSyncMenuOpen(false)}
                          className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-xs space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-600 font-medium">
                            {lang === 'hi' ? 'पेंडिंग ऑफलाइन लॉग' : 'Pending Offline Logs'}
                          </span>
                          <span className="font-mono-tabular font-extrabold text-slate-900">
                            {offlineQueue.length}
                          </span>
                        </div>
                        {lastSyncedAtIso && (
                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span>{lang === 'hi' ? 'अंतिम सिंक' : 'Last Synced'}</span>
                            <span className="font-mono-tabular">
                              {new Date(lastSyncedAtIso).toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: true,
                              })}
                            </span>
                          </div>
                        )}
                        {offlineQueue.length > 0 && (
                          <div className="pt-1.5 border-t border-slate-200 space-y-1 max-h-28 overflow-y-auto">
                            {offlineQueue.slice(-4).map((q) => (
                              <div
                                key={q.id}
                                className="text-[11px] text-slate-700 truncate flex items-center gap-1"
                              >
                                <CloudOff className="w-3 h-3 text-amber-600 shrink-0" />
                                <span className="truncate">{q.summary}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col gap-2">
                        {isOnline && offlineQueue.length > 0 && (
                          <button
                            type="button"
                            disabled={isSyncingOffline}
                            onClick={() => void syncOfflineQueue()}
                            className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${isSyncingOffline ? 'animate-spin' : ''}`}
                            />
                            <span>
                              {lang === 'hi'
                                ? `अभी सिंक करें (${offlineQueue.length})`
                                : `Sync Now (${offlineQueue.length})`}
                            </span>
                          </button>
                        )}

                        {isBrowserOnline && (
                          <button
                            type="button"
                            onClick={() => {
                              toggleSimulatedOffline();
                              setSyncMenuOpen(false);
                            }}
                            className={`w-full min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                              simulatedOffline
                                ? 'bg-slate-900 border-slate-900 text-amber-400 hover:bg-slate-800'
                                : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                            }`}
                          >
                            {simulatedOffline ? (
                              <>
                                <Wifi className="w-3.5 h-3.5" />
                                <span>
                                  {lang === 'hi'
                                    ? 'ऑनलाइन वापस जाएँ (ऑटो-सिंक)'
                                    : 'Go Back Online (Trigger Auto-Sync)'}
                                </span>
                              </>
                            ) : (
                              <>
                                <WifiOff className="w-3.5 h-3.5 text-amber-600" />
                                <span>
                                  {lang === 'hi'
                                    ? 'ऑफलाइन मोड टेस्ट करें'
                                    : 'Simulate Offline Mode'}
                                </span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div
                className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-xl shrink-0"
                role="group"
                aria-label="Language toggle EN / Hindi"
                title={t.independentLangHint}
              >
                <span className="hidden sm:inline-flex pl-2 pr-1 text-slate-500">
                  <Languages className="w-3.5 h-3.5" />
                </span>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  aria-pressed={lang === 'en'}
                  className={`min-h-[34px] px-2 sm:px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    lang === 'en'
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLang('hi')}
                  aria-pressed={lang === 'hi'}
                  className={`min-h-[34px] px-2 sm:px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    lang === 'hi'
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  हिंदी
                </button>
              </div>

              <div
                className="flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-xl shrink-0"
                role="tablist"
                aria-label="Switch between Field Sales Employee and Admin / Manager views"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={role === 'officer'}
                  onClick={() => setRole('officer')}
                  className={`min-h-[34px] px-2 sm:px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    role === 'officer'
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">{t.fieldOfficer}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={role === 'employer'}
                  onClick={() => setRole('employer')}
                  className={`min-h-[34px] px-2 sm:px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    role === 'employer'
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">{t.employer}</span>
                  {pendingEmployerCount > 0 && (
                    <span className="font-mono-tabular text-[11px]">({pendingEmployerCount})</span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Slim Offline Banner when disconnected */}
          {!isOnline && (
            <div className="bg-amber-500 text-slate-950 px-3 sm:px-6 py-1.5 text-xs font-bold">
              <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <WifiOff className="w-3.5 h-3.5 shrink-0" />
                  {lang === 'hi'
                    ? `ऑफलाइन मोड सक्रिय (${offlineQueue.length} लॉग पेंडिंग) — आप पंच-इन, क्लाइंट विज़िट और GPS रिकॉर्ड कर सकते हैं।`
                    : `Offline Mode (${offlineQueue.length} pending) — Punch-Ins, site visits & GPS logs are saving locally and will auto-sync when internet returns.`}
                </span>
                {simulatedOffline && isBrowserOnline && (
                  <button
                    type="button"
                    onClick={toggleSimulatedOffline}
                    className="px-2.5 py-0.5 rounded-md bg-slate-950 text-amber-400 text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    {lang === 'hi' ? 'ऑनलाइन करें और सिंक करें' : 'Reconnect & Auto-Sync'}
                  </button>
                )}
              </div>
            </div>
          )}
        </header>

        {/* WORKSPACE CONTEXT TOOLBAR */}
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            {role === 'officer' ? (
              officers.length === 0 ? (
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <span className="font-semibold text-slate-600">
                    {lang === 'hi'
                      ? 'अभी कोई फील्ड अधिकारी नहीं जोड़ा गया है'
                      : 'No field officers added yet'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRole('employer')}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold cursor-pointer whitespace-nowrap"
                  >
                    {t.addFieldOfficerBtn}
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor="active-officer-select"
                    className="text-xs font-semibold text-slate-500 whitespace-nowrap"
                  >
                    {t.activeOfficer}
                  </label>
                  <select
                    id="active-officer-select"
                    value={selectedOfficerId}
                    onChange={(e) => setSelectedOfficerId(e.target.value)}
                    className="min-h-[38px] px-3 py-1 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    {officers.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name} ({o.employeeCode}) — {translateEnum(o.activeStatus, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              )
            ) : (
              <div className="text-xs font-medium text-slate-600">
                {t.employerCommandBanner(officers.length)}
              </div>
            )}

            <div className="flex items-center gap-1.5 lg:hidden">
              <input
                ref={mobileLogoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleMobileLogoFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => mobileLogoInputRef.current?.click()}
                className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-amber-600" />
                <span>{customLogoUrl ? t.changeLogo : t.uploadLogo}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.resetDemo}</span>
              </button>
              <button
                type="button"
                onClick={() => void signOutWorkspace()}
                className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.exit}</span>
              </button>
            </div>
          </div>
        </div>

        {/* MAIN VIEWPORT CONTENT */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10">
          {loadingData ? (
            <div className="space-y-4">
              <div className="h-28 rounded-2xl bg-slate-200/70 animate-pulse" />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="h-40 rounded-2xl bg-slate-200/70 animate-pulse" />
                <div className="h-40 rounded-2xl bg-slate-200/70 animate-pulse" />
                <div className="h-40 rounded-2xl bg-slate-200/70 animate-pulse" />
              </div>
            </div>
          ) : role === 'employer' ? (
            <EmployerDashboard />
          ) : officerTab === 'attendance' ? (
            <AttendanceView onQuickLogVisit={() => setOfficerTab('sales')} />
          ) : officerTab === 'sales' ? (
            <SalesView />
          ) : officerTab === 'gps_ta' ? (
            <GpsTaView />
          ) : (
            <ProfileView />
          )}
        </main>

        {/* MOBILE FIXED BOTTOM TAB BAR (Employee View: Home/Attendance, Visits/Sales, TA Claims, Profile) */}
        {role === 'officer' && (
          <nav
            aria-label="Mobile Employee Navigation"
            className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200"
          >
            <div className="grid grid-cols-4 h-16">
              <button
                type="button"
                onClick={() => setOfficerTab('attendance')}
                className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors px-1 ${
                  officerTab === 'attendance' ? 'text-amber-600' : 'text-slate-500'
                }`}
              >
                <Clock className="w-5 h-5" />
                <span className="text-[11px] font-semibold truncate max-w-full">
                  {t.navAttendanceShort}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setOfficerTab('sales')}
                className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors px-1 ${
                  officerTab === 'sales' ? 'text-amber-600' : 'text-slate-500'
                }`}
              >
                <TrendingUp className="w-5 h-5" />
                <span className="text-[11px] font-semibold truncate max-w-full">
                  {t.navSalesShort}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setOfficerTab('gps_ta')}
                className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors px-1 ${
                  officerTab === 'gps_ta' ? 'text-amber-600' : 'text-slate-500'
                }`}
              >
                <MapPin className="w-5 h-5" />
                <span className="text-[11px] font-semibold truncate max-w-full">
                  {t.navGpsTaShort}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setOfficerTab('profile')}
                className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors px-1 ${
                  officerTab === 'profile' ? 'text-amber-600' : 'text-slate-500'
                }`}
              >
                <User className="w-5 h-5" />
                <span className="text-[11px] font-semibold truncate max-w-full">
                  {t.navEmployerShort}
                </span>
              </button>
            </div>
          </nav>
        )}
      </div>

      {/* INLINE RESET DEMO DATA CONFIRMATION MODAL */}
      {confirmReset && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 id="reset-modal-title" className="font-display text-lg font-bold text-slate-900">
              {t.resetModalTitle}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">{t.resetModalBody}</p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleConfirmReset()}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {busyAction ? t.resetting : t.resetDemoData}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NON-INTRUSIVE TOAST NOTIFICATION WITH GREEN CHECKMARK */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:max-w-md z-50"
        >
          <div
            className={`pl-4 pr-2 py-2.5 rounded-xl border shadow-lg text-sm font-semibold flex items-center justify-between gap-2.5 ${
              toast.tone === 'error'
                ? 'bg-red-950 text-red-100 border-red-800'
                : toast.tone === 'info'
                ? 'bg-slate-900 text-slate-100 border-slate-700'
                : 'bg-slate-900 text-white border-emerald-500/50'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {toast.tone === 'error' ? (
                <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
              ) : (
                <CheckCircle2
                  className={`w-5 h-5 shrink-0 ${
                    toast.tone === 'info' ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                />
              )}
              <span className="leading-snug">{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Dismiss notification"
              className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-white/10 text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AgencyProvider>
        <WorkspaceShell />
      </AgencyProvider>
    </ErrorBoundary>
  );
}
