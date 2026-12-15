import { AttendanceLog, SolarSitePoint } from '../types';

/**
 * Geographic regional reference hubs across Baiswara (Raebareli / Unnao / Lucknow South)
 * for map projection and optional quick-pick town coordinates. No mock client or staff data.
 */
export const BAISWARA_SITES: SolarSitePoint[] = [
  {
    id: 'hq-lalganj',
    name: 'Baiswara Solar Agency HQ',
    town: 'Lalganj, Raebareli',
    type: 'Agency HQ',
    lat: 26.1568,
    lng: 80.9682,
  },
  {
    id: 'hub-raebareli',
    name: 'Raebareli Town',
    town: 'Raebareli',
    type: 'Dealer',
    lat: 26.2309,
    lng: 81.2409,
  },
  {
    id: 'hub-dalmau',
    name: 'Dalmau Road',
    town: 'Dalmau',
    type: 'Commercial Site',
    lat: 26.0685,
    lng: 81.0315,
  },
  {
    id: 'hub-unnao',
    name: 'Unnao Bypass',
    town: 'Unnao',
    type: 'Dealer',
    lat: 26.5393,
    lng: 80.4878,
  },
  {
    id: 'hub-bighapur',
    name: 'Bighapur Tehsil',
    town: 'Bighapur, Unnao',
    type: 'Agri Pump Site',
    lat: 26.3516,
    lng: 80.6845,
  },
  {
    id: 'hub-bachhrawan',
    name: 'Bachhrawan',
    town: 'Bachhrawan',
    type: 'Commercial Site',
    lat: 26.4723,
    lng: 81.1166,
  },
  {
    id: 'hub-salon',
    name: 'Salon Market',
    town: 'Salon',
    type: 'Dealer',
    lat: 26.0281,
    lng: 81.4526,
  },
  {
    id: 'hub-mohanlalganj',
    name: 'Mohanlalganj',
    town: 'Lucknow South',
    type: 'Dealer',
    lat: 26.6879,
    lng: 80.9852,
  },
];

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getOffsetDateKey(daysAgo: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - daysAgo);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateHaversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 1.24 * 10) / 10;
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatInrExact(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatTimeShort(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatDurationMinutes(mins: number): string {
  const safe = Math.max(0, Math.round(mins));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export type CalendarDayStatus =
  | 'On Field'
  | 'Present'
  | 'Late'
  | 'Absent'
  | 'Weekend'
  | 'Future'
  | 'Unlogged';

export interface MonthlyCalendarCell {
  day: number;
  dateKey: string;
  status: CalendarDayStatus;
}

/**
 * Builds the current month's attendance calendar strictly from real logged shifts.
 * Zero fabricated historical records are generated.
 */
export function buildMonthlyAttendanceCalendar(
  _officerId: string,
  officerLogs: AttendanceLog[]
): MonthlyCalendarCell[] {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayDay = now.getDate();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const logByDate = new Map<string, AttendanceLog>();
  for (const log of officerLogs) {
    if (!logByDate.has(log.dateKey)) {
      logByDate.set(log.dateKey, log);
    }
  }

  const cells: MonthlyCalendarCell[] = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dt = new Date(year, month, day);
    const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const existing = logByDate.get(dateKey);

    let status: CalendarDayStatus;
    if (existing) {
      if (existing.status === 'Checked In' || existing.status === 'On Break') {
        status = 'On Field';
      } else if (existing.status === 'Late') {
        status = 'Late';
      } else {
        status = 'Present';
      }
    } else if (day > todayDay) {
      status = 'Future';
    } else if (dt.getDay() === 0) {
      status = 'Weekend';
    } else {
      status = 'Unlogged';
    }

    cells.push({ day, dateKey, status });
  }
  return cells;
}
