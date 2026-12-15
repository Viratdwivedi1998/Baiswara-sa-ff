import React, { useMemo } from 'react';
import {
  Award,
  Calendar,
  MapPin,
  Phone,
  Shield,
  TrendingUp,
  User,
  Wallet,
} from 'lucide-react';
import { useAgency } from '../context/AgencyContext';
import {
  buildMonthlyAttendanceCalendar,
  formatInr,
  formatInrExact,
} from '../data/demoData';
import { translateEnum } from '../i18n/translations';
import { BrandLogo } from './BrandLogo';

export const ProfileView: React.FC = () => {
  const {
    officers,
    selectedOfficerId,
    attendanceLogs,
    taClaims,
    salesRecords,
    config,
    setRole,
    lang,
    t,
  } = useAgency();

  const officer = useMemo(
    () => officers.find((o) => o.id === selectedOfficerId) ?? officers[0] ?? null,
    [officers, selectedOfficerId]
  );

  const officerLogs = useMemo(
    () => attendanceLogs.filter((l) => l.officerId === officer?.id),
    [attendanceLogs, officer?.id]
  );

  const officerTa = useMemo(
    () => taClaims.filter((c) => c.officerId === officer?.id),
    [taClaims, officer?.id]
  );

  const officerSales = useMemo(
    () => salesRecords.filter((s) => s.officerId === officer?.id),
    [salesRecords, officer?.id]
  );

  const calendarCells = useMemo(
    () => (officer ? buildMonthlyAttendanceCalendar(officer.id, officerLogs) : []),
    [officer, officerLogs]
  );

  if (!officer) {
    return (
      <div className="space-y-6">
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
            className="min-h-[48px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Shield className="w-4 h-4 text-amber-400" />
            <span>
              {lang === 'hi'
                ? 'एडमिन व्यू खोलें और फील्ड अधिकारी जोड़ें'
                : "Open Admin View & Click 'Add Field Officer'"}
            </span>
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <BrandLogo variant="splash" showUploadControl />
        </div>
      </div>
    );
  }

  const bookedKw = officerSales
    .filter((s) => s.stage === 'Order Booked')
    .reduce((acc, s) => acc + s.capacityKw, 0);
  const bookedRev = officerSales
    .filter((s) => s.stage === 'Order Booked')
    .reduce((acc, s) => acc + s.amountInr, 0);
  const approvedTa = officerTa
    .filter((c) => c.status === 'Approved' || c.status === 'Reimbursed')
    .reduce((acc, c) => acc + c.totalTaAmount, 0);
  const totalKm = officerTa.reduce((acc, c) => acc + c.distanceKm, 0);
  const presentDays = calendarCells.filter(
    (c) => c.status === 'Present' || c.status === 'On Field'
  ).length;

  const initials = officer.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
          {lang === 'hi' ? 'कर्मचारी प्रोफ़ाइल और सारांश' : 'Employee Profile & Summary'}
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Baiswara S.A. FF · {officer.employeeCode} · {officer.territory}
        </p>
      </div>

      {/* Identity Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-2xl bg-slate-900 text-amber-400 font-display font-extrabold text-xl flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-xl font-extrabold text-slate-900">
                {officer.name}
              </h3>
              <span className="font-mono-tabular text-xs font-semibold text-slate-500">
                {officer.employeeCode}
              </span>
            </div>
            <p className="text-sm text-slate-600 mt-0.5">{officer.roleTitle}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 mt-2">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-amber-600" />
                {officer.territory}
              </span>
              <span className="inline-flex items-center gap-1 font-mono-tabular">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                {officer.phone}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setRole('employer')}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Shield className="w-4 h-4 text-amber-400" />
          <span>{lang === 'hi' ? 'एडमिन / मैनेजर व्यू खोलें' : 'Switch to Admin / Manager View'}</span>
        </button>
      </div>

      {/* 4 Monthly Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Calendar className="w-3.5 h-3.5 text-emerald-600" />
            <span>{lang === 'hi' ? 'मासिक उपस्थिति' : 'Monthly Present Days'}</span>
          </div>
          <div className="font-mono-tabular text-2xl font-extrabold text-slate-900 mt-1.5">
            {presentDays} {lang === 'hi' ? 'दिन' : 'days'}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {translateEnum(officer.activeStatus, lang)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <TrendingUp className="w-3.5 h-3.5 text-amber-600" />
            <span>{lang === 'hi' ? 'क्लोज़्ड सोलर क्षमता' : 'Closed Solar Capacity'}</span>
          </div>
          <div className="font-mono-tabular text-2xl font-extrabold text-slate-900 mt-1.5">
            {bookedKw.toFixed(1)} kW
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono-tabular">
            {t.targetLabel}: {officer.monthlyKwTarget} kW
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Award className="w-3.5 h-3.5 text-blue-600" />
            <span>{lang === 'hi' ? 'कुल बिक्री मूल्य' : 'Closed Revenue'}</span>
          </div>
          <div className="font-mono-tabular text-2xl font-extrabold text-emerald-700 mt-1.5">
            {formatInr(bookedRev)}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono-tabular">
            {t.targetLabel}: {formatInr(officer.monthlyRevenueTarget)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Wallet className="w-3.5 h-3.5 text-amber-600" />
            <span>{lang === 'hi' ? 'स्वीकृत यात्रा भत्ता' : 'Approved TA'}</span>
          </div>
          <div className="font-mono-tabular text-2xl font-extrabold text-slate-900 mt-1.5">
            {formatInrExact(approvedTa)}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono-tabular">
            {totalKm.toFixed(1)} km @ ₹{config.taRatePerKm.toFixed(2)}/km
          </div>
        </div>
      </div>

      {/* Company Logo & Policy Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <User className="w-4 h-4 text-amber-600" />
          <h3 className="font-display text-base font-bold text-slate-900">
            {lang === 'hi' ? 'एजेंसी ब्रांडिंग एवं TA नीति' : 'Agency Branding & TA Policy'}
          </h3>
        </div>

        <BrandLogo variant="splash" showUploadControl />

        <div className="border-t border-slate-200 pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-600">
          <div>
            <div className="font-semibold text-slate-900">
              {lang === 'hi' ? '2-व्हीलर TA दर' : '2-Wheeler TA Rate'}
            </div>
            <div className="font-mono-tabular mt-0.5">
              ₹{config.taRatePerKm.toFixed(2)} / km + ₹{config.dailyAllowanceDefault} DA
            </div>
          </div>
          <div>
            <div className="font-semibold text-slate-900">
              {lang === 'hi' ? 'एंटी-फ्रॉड न्यूनतम दूरी' : 'Anti-Fraud Minimum Distance'}
            </div>
            <div className="mt-0.5">
              {lang === 'hi'
                ? '≥ 2.0 km + ≥ 1 सत्यापित क्लाइंट विज़िट अनिवार्य'
                : '≥ 2.0 km + ≥ 1 verified client site GPS visit required'}
            </div>
          </div>
          <div>
            <div className="font-semibold text-slate-900">
              {lang === 'hi' ? 'अंतिम जीपीएस स्थान' : 'Last Recorded GPS'}
            </div>
            <div className="font-mono-tabular mt-0.5">
              {officer.lastLat.toFixed(4)}°N, {officer.lastLng.toFixed(4)}°E
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
