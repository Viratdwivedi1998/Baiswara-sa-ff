export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export type ViewRole = 'officer' | 'employer';
export type OfficerTab = 'attendance' | 'sales' | 'gps_ta' | 'profile';
export type EmployerTab = 'overview' | 'attendance' | 'gps_ta' | 'sales' | 'audit';

export type OfficerActiveStatus = 'Checked In' | 'On Break' | 'Checked Out' | 'Offline';
export type ShiftType = 'Field Visit' | 'Dealer Meet' | 'Site Survey';
export type AttendanceStatus = 'Checked In' | 'On Break' | 'Checked Out' | 'Late';
export type ApprovalStatus = 'Pending' | 'Approved' | 'Flagged';
export type TaStatus = 'Pending' | 'Approved' | 'Queried' | 'Reimbursed';
export type CustomerType = 'Dealer' | 'Commercial' | 'Residential' | 'Agricultural';
export type ProductType = 'Mono PERC' | 'TOPCon' | 'Bifacial' | 'Inverter/BOS';
export type SaleStage = 'Inquiry' | 'Site Survey' | 'Quote Sent' | 'Order Booked';
export type SolarConnectionType = 'On-Grid' | 'Off-Grid' | 'Hybrid';
export type SolarRoofType = 'RCC' | 'Tin Shed' | 'Ground';
export type AuditModule = 'Attendance' | 'GPS & TA' | 'Sales' | 'Team' | 'System';

export interface AgencyConfig {
  ownerId: string;
  companyName: string;
  taRatePerKm: number;
  dailyAllowanceDefault: number;
  demoSeeded: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FieldOfficer {
  id: string;
  ownerId: string;
  name: string;
  employeeCode: string;
  roleTitle: string;
  territory: string;
  phone: string;
  monthlyKwTarget: number;
  monthlyRevenueTarget: number;
  activeStatus: OfficerActiveStatus;
  lastLat: number;
  lastLng: number;
  lastLocationName: string;
  trackingActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceLog {
  id: string;
  ownerId: string;
  officerId: string;
  officerName: string;
  dateKey: string;
  shiftType: ShiftType;
  status: AttendanceStatus;
  checkInIso: string;
  checkOutIso: string;
  durationMinutes: number;
  locationNote: string;
  proofNote: string;
  approvalStatus: ApprovalStatus;
  employerNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TaClaim {
  id: string;
  ownerId: string;
  officerId: string;
  officerName: string;
  dateKey: string;
  routeTitle: string;
  stopsCount: number;
  distanceKm: number;
  ratePerKm: number;
  travelAmount: number;
  dailyAllowance: number;
  tollOtherAmount: number;
  totalTaAmount: number;
  waypointsSummary: string;
  lastLat: number;
  lastLng: number;
  status: TaStatus;
  employerNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SalesRecord {
  id: string;
  ownerId: string;
  officerId: string;
  officerName: string;
  customerName: string;
  customerType: CustomerType;
  location: string;
  productType: ProductType;
  capacityKw: number;
  amountInr: number;
  stage: SaleStage;
  dateKey: string;
  notes: string;
  connectionType?: SolarConnectionType;
  roofType?: SolarRoofType;
  nextFollowUpDate?: string;
  employerVerified: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  ownerId: string;
  actorName: string;
  actorRole: 'Field Officer' | 'Employer';
  module: AuditModule;
  actionSummary: string;
  targetId: string;
  createdAt?: unknown;
  createdAtIso?: string;
}

export interface SolarSitePoint {
  id: string;
  name: string;
  town: string;
  type: 'Agency HQ' | 'Dealer' | 'Commercial Site' | 'Agri Pump Site';
  lat: number;
  lng: number;
}

export type PhotoProofType = 'Selfie' | 'Odometer' | 'Site Photo';
export type PhotoProofContext = 'punch_in' | 'punch_out' | 'client_visit';

export interface CapturedPhotoPayload {
  proofType: PhotoProofType;
  dataUrl: string;
  capturedAtIso: string;
  lat: number;
  lng: number;
  locationLabel: string;
}

export interface PhotoProofRecord extends CapturedPhotoPayload {
  id: string;
  officerId: string;
  officerName: string;
  recordId: string;
  context: PhotoProofContext;
  offlineCaptured?: boolean;
}

export type OfflineActionType =
  | 'check_in'
  | 'check_out'
  | 'toggle_break'
  | 'log_visit'
  | 'gps_ping'
  | 'submit_ta';

export interface OfflineQueueItem {
  id: string;
  action: OfflineActionType;
  createdAtIso: string;
  officerId: string;
  officerName: string;
  recordId: string;
  summary: string;
  payload: Record<string, unknown>;
}

/**
 * Verbatim validation boundary constants synchronized with firebase-blueprint.json & firestore.rules
 */
export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  EMP_CODE_PATTERN: /^[A-Z0-9-]+$/,
  DATE_KEY_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  NAME_MAX: 80,
  ROLE_MAX: 60,
  TERRITORY_MAX: 80,
  PHONE_MAX: 20,
  LOCATION_MAX: 120,
  NOTE_MAX: 200,
  SALES_NOTE_MAX: 300,
  WAYPOINTS_MAX: 400,
  AUDIT_SUMMARY_MAX: 240,
  CUSTOMER_MAX: 100,
  ROUTE_TITLE_MAX: 120,
  TA_RATE_MIN: 0.5,
  TA_RATE_MAX: 50,
} as const;

export function clampStr(val: string, maxLen: number, fallback = ''): string {
  const cleaned = (val ?? '').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLen);
}

export function clampNum(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}
