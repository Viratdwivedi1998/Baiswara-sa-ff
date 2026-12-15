import { AttendanceLog, FieldOfficer, SalesRecord, TaClaim } from '../types';
import { formatTimeShort } from '../data/demoData';
import { extractSolarLeadMeta } from './solarLeadMeta';

/**
 * Safely escapes a value for RFC-4180 CSV and neutralizes Excel formula injection
 * (leading =, +, -, @, \t, \r).
 */
function csvCell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const sanitized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

function csvRow(cells: Array<string | number | boolean | null | undefined>): string {
  return cells.map(csvCell).join(',');
}

export interface ExportReportParams {
  officers: FieldOfficer[];
  attendanceLogs: AttendanceLog[];
  taClaims: TaClaim[];
  salesRecords: SalesRecord[];
  selectedEmployeeId: string; // 'ALL' or officer.id
  startDate: string; // YYYY-MM-DD or ''
  endDate: string; // YYYY-MM-DD or ''
}

export interface FilteredReportData {
  officers: FieldOfficer[];
  attendanceLogs: AttendanceLog[];
  taClaims: TaClaim[];
  salesRecords: SalesRecord[];
  totalDistanceKm: number;
  approvedTaInr: number;
  bookedKw: number;
  employeeLabel: string;
}

export function filterReportDataset(params: ExportReportParams): FilteredReportData {
  const { officers, attendanceLogs, taClaims, salesRecords, selectedEmployeeId, startDate, endDate } =
    params;

  const inRange = (dateKey: string) => {
    if (startDate && dateKey < startDate) return false;
    if (endDate && dateKey > endDate) return false;
    return true;
  };

  const matchedOfficers =
    selectedEmployeeId === 'ALL'
      ? officers
      : officers.filter((o) => o.id === selectedEmployeeId);

  const matchedAtt = attendanceLogs.filter(
    (l) => (selectedEmployeeId === 'ALL' || l.officerId === selectedEmployeeId) && inRange(l.dateKey)
  );
  const matchedTa = taClaims.filter(
    (c) => (selectedEmployeeId === 'ALL' || c.officerId === selectedEmployeeId) && inRange(c.dateKey)
  );
  const matchedSales = salesRecords.filter(
    (s) => (selectedEmployeeId === 'ALL' || s.officerId === selectedEmployeeId) && inRange(s.dateKey)
  );

  const totalDistanceKm = matchedTa.reduce((sum, c) => sum + c.distanceKm, 0);
  const approvedTaInr = matchedTa
    .filter((c) => c.status === 'Approved' || c.status === 'Reimbursed')
    .reduce((sum, c) => sum + c.totalTaAmount, 0);
  const bookedKw = matchedSales
    .filter((s) => s.stage === 'Order Booked')
    .reduce((sum, s) => sum + s.capacityKw, 0);

  const employeeLabel =
    selectedEmployeeId === 'ALL'
      ? 'All Employees'
      : matchedOfficers[0]?.name ?? 'Selected Employee';

  return {
    officers: matchedOfficers,
    attendanceLogs: matchedAtt,
    taClaims: matchedTa,
    salesRecords: matchedSales,
    totalDistanceKm: Math.round(totalDistanceKm * 10) / 10,
    approvedTaInr: Math.round(approvedTaInr * 100) / 100,
    bookedKw: Math.round(bookedKw * 10) / 10,
    employeeLabel,
  };
}

export function buildAdminCsvContent(params: ExportReportParams): {
  csvText: string;
  filename: string;
  summary: FilteredReportData;
} {
  const data = filterReportDataset(params);
  const lines: string[] = [];

  const rangeLabel =
    params.startDate || params.endDate
      ? `${params.startDate || 'Start'} to ${params.endDate || 'Present'}`
      : 'All Dates';

  // Report Header
  lines.push(csvRow(['Baiswara Solar Agency — Baiswara S.A. FF Management Report']));
  lines.push(csvRow(['Employee Filter', data.employeeLabel, 'Date Range', rangeLabel]));
  lines.push(csvRow(['Generated At', new Date().toLocaleString('en-IN')]));
  lines.push('');

  // Section 1: Employee Executive Summary
  lines.push(csvRow(['SECTION 1: EMPLOYEE SUMMARY (ATTENDANCE, GPS, APPROVED TA & SOLAR SALES)']));
  lines.push(
    csvRow([
      'Employee Code',
      'Employee Name',
      'Territory',
      'Attendance Logs',
      'Total GPS Distance (km)',
      'Approved TA (INR)',
      'Pending TA (INR)',
      'Logged Solar Leads',
      'Booked Solar Capacity (kW)',
      'Booked Deal Value (INR)',
    ])
  );

  for (const off of data.officers) {
    const offAtt = data.attendanceLogs.filter((l) => l.officerId === off.id);
    const offTa = data.taClaims.filter((c) => c.officerId === off.id);
    const offSales = data.salesRecords.filter((s) => s.officerId === off.id);

    const dist = Math.round(offTa.reduce((s, c) => s + c.distanceKm, 0) * 10) / 10;
    const approvedTa =
      Math.round(
        offTa
          .filter((c) => c.status === 'Approved' || c.status === 'Reimbursed')
          .reduce((s, c) => s + c.totalTaAmount, 0) * 100
      ) / 100;
    const pendingTa =
      Math.round(
        offTa.filter((c) => c.status === 'Pending').reduce((s, c) => s + c.totalTaAmount, 0) * 100
      ) / 100;
    const bookedSales = offSales.filter((s) => s.stage === 'Order Booked');
    const bookedKw = Math.round(bookedSales.reduce((s, d) => s + d.capacityKw, 0) * 10) / 10;
    const bookedVal = Math.round(bookedSales.reduce((s, d) => s + d.amountInr, 0));

    lines.push(
      csvRow([
        off.employeeCode,
        off.name,
        off.territory,
        offAtt.length,
        dist.toFixed(1),
        approvedTa.toFixed(2),
        pendingTa.toFixed(2),
        offSales.length,
        bookedKw.toFixed(1),
        bookedVal,
      ])
    );
  }
  lines.push('');

  // Section 2: Daily Attendance Logs
  lines.push(csvRow(['SECTION 2: DAILY ATTENDANCE LOGS']));
  lines.push(
    csvRow([
      'Date',
      'Employee Name',
      'Shift Type',
      'Status',
      'Punch-In Time',
      'Punch-Out Time',
      'Duration (mins)',
      'GPS / Location Note',
      'Approval Status',
      'Admin Remark',
    ])
  );
  for (const log of data.attendanceLogs) {
    lines.push(
      csvRow([
        log.dateKey,
        log.officerName,
        log.shiftType,
        log.status,
        formatTimeShort(log.checkInIso),
        log.checkOutIso ? formatTimeShort(log.checkOutIso) : 'Active',
        log.durationMinutes,
        log.locationNote,
        log.approvalStatus,
        log.employerNote,
      ])
    );
  }
  lines.push('');

  // Section 3: GPS Travel & TA Claims
  lines.push(csvRow(['SECTION 3: GPS DISTANCE & TRAVELLING ALLOWANCE (TA) CLAIMS']));
  lines.push(
    csvRow([
      'Date',
      'Employee Name',
      'Route Title',
      'Verified Stops',
      'GPS Distance (km)',
      'Rate (INR/km)',
      'Travel Amount (INR)',
      'Daily Allowance (INR)',
      'Toll/Other (INR)',
      'Total TA (INR)',
      'TA Status',
      'Employer Note',
    ])
  );
  for (const c of data.taClaims) {
    lines.push(
      csvRow([
        c.dateKey,
        c.officerName,
        c.routeTitle,
        c.stopsCount,
        c.distanceKm.toFixed(1),
        c.ratePerKm.toFixed(2),
        c.travelAmount.toFixed(2),
        c.dailyAllowance.toFixed(2),
        c.tollOtherAmount.toFixed(2),
        c.totalTaAmount.toFixed(2),
        c.status,
        c.employerNote,
      ])
    );
  }
  lines.push('');

  // Section 4: Logged Solar Sales Leads
  lines.push(csvRow(['SECTION 4: LOGGED SOLAR SALES LEADS & FOLLOW-UPS']));
  lines.push(
    csvRow([
      'Date',
      'Employee Name',
      'Client Name',
      'Segment',
      'Location',
      'System Capacity (kW)',
      'Connection Type',
      'Roof Type',
      'Product Type',
      'Estimated Deal Value (INR)',
      'Lead Stage',
      'Next Follow-up Date',
      'Admin Verified',
      'Notes',
    ])
  );
  for (const s of data.salesRecords) {
    const meta = extractSolarLeadMeta(s);
    lines.push(
      csvRow([
        s.dateKey,
        s.officerName,
        s.customerName,
        s.customerType,
        s.location,
        s.capacityKw,
        meta.connectionType,
        meta.roofType,
        s.productType,
        s.amountInr,
        s.stage,
        meta.nextFollowUpDate || 'Not Set',
        s.employerVerified ? 'Yes' : 'No',
        meta.cleanNotes,
      ])
    );
  }

  // Prepend UTF-8 BOM so Microsoft Excel renders ₹ and Devanagari cleanly
  const csvText = '\uFEFF' + lines.join('\r\n');
  const slugEmp = data.employeeLabel.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'All';
  const slugStart = params.startDate || 'All';
  const slugEnd = params.endDate || new Date().toISOString().slice(0, 10);
  const filename = `Baiswara_SA_FF_Report_${slugEmp}_${slugStart}_to_${slugEnd}.csv`;

  return { csvText, filename, summary: data };
}

export function triggerCsvDownload(csvText: string, filename: string): void {
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
