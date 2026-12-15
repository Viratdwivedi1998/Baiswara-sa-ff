import React from 'react';
import {
  ArrowRight,
  Clock,
  Languages,
  MapPin,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { useAgency } from '../context/AgencyContext';
import { BrandLogo } from './BrandLogo';

export const LoginSplash: React.FC = () => {
  const { signInGoogle, enterLocalPreview, busyAction, dataError, lang, setLang, t } =
    useAgency();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      {/* Top Splash Header with Exact BrandLogo & Instant Language Toggle */}
      <header className="w-full bg-white border-b border-slate-200 px-4 sm:px-8 py-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <BrandLogo variant="splash" showUploadControl />

          <div
            className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-xl shrink-0"
            role="group"
            aria-label="Language toggle"
          >
            <span className="pl-2 pr-1 text-slate-500">
              <Languages className="w-3.5 h-3.5" />
            </span>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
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
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                lang === 'hi'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              हिंदी
            </button>
          </div>
        </div>
      </header>

      {/* Main Focal Entry */}
      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:py-14">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Sign-In Card */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 flex flex-col justify-between">
            <div className="space-y-4">
              <p className="text-xs font-semibold text-amber-700 tracking-wide">
                {t.splashKicker}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                {t.appName}
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                {t.splashSubtitle}
              </p>
            </div>

            <div className="mt-8 space-y-3">
              {dataError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                  {dataError}
                </div>
              )}

              <button
                type="button"
                disabled={busyAction}
                onClick={() => void signInGoogle()}
                className="w-full min-h-[52px] px-5 py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white font-semibold text-sm sm:text-base flex items-center justify-center gap-3 transition-all cursor-pointer disabled:opacity-60"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                </svg>
                <span>{busyAction ? t.connectingCloud : t.signInGoogle}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                disabled={busyAction}
                onClick={enterLocalPreview}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {t.openLocalPreview}
              </button>

              <p className="text-xs text-slate-500 pt-1 leading-relaxed">{t.splashFootnote}</p>
            </div>
          </div>

          {/* Right Operational Summary */}
          <div className="lg:col-span-5 bg-slate-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                {t.threeInterfacesTitle}
              </h2>
              <p className="text-sm text-slate-300 mt-1 leading-relaxed">
                {t.threeInterfacesDesc}
              </p>

              <div className="mt-6 space-y-5">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 text-amber-400 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">{t.feature1Title}</h3>
                    <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                      {t.feature1Desc}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 text-amber-400 flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">{t.feature2Title}</h3>
                    <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                      {t.feature2Desc}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 text-amber-400 flex items-center justify-center shrink-0">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">{t.feature3Title}</h3>
                    <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                      {t.feature3Desc}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-5 border-t border-slate-800 flex items-center gap-2.5 text-xs text-slate-300">
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{t.splashFooterBadge}</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
