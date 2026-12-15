import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError } from '../firebase';
import {
  AgencyConfig,
  ApprovalStatus,
  AttendanceLog,
  AuditLog,
  AuditModule,
  CapturedPhotoPayload,
  clampNum,
  clampStr,
  CustomerType,
  FieldOfficer,
  OfflineQueueItem,
  OperationType,
  PhotoProofContext,
  PhotoProofRecord,
  ProductType,
  SaleStage,
  SalesRecord,
  sanitizeId,
  SCHEMA_LIMITS,
  ShiftType,
  SolarConnectionType,
  SolarRoofType,
  TaClaim,
  TaStatus,
  ViewRole,
} from '../types';
import { getTodayDateKey } from '../data/demoData';
import { AppLang, DICTIONARY, Translations } from '../i18n/translations';
import {
  loadStoredPhotoProofs,
  PHOTO_PROOFS_STORAGE_KEY,
  saveStoredPhotoProofs,
} from '../utils/photoProofs';
import { encodeSolarMetaIntoNotes, extractSolarLeadMeta } from '../utils/solarLeadMeta';

const LOGO_STORAGE_KEY = 'bsa_company_logo_v1';
const LOCAL_DATA_KEY = 'bsa_production_workspace_v2';
const LOCAL_SESSION_KEY = 'bsa_local_session_active_v2';
const OFFLINE_QUEUE_KEY = 'bsa_offline_queue_v2';
const SIM_OFFLINE_KEY = 'bsa_sim_offline_v1';
const ACTIVE_ROLE_KEY = 'bsa_active_role_v1';
const SELECTED_OFFICER_KEY = 'bsa_selected_officer_v1';
const OFFICER_LANG_KEY = 'bsa_officer_lang_v1';
const EMPLOYER_LANG_KEY = 'bsa_employer_lang_v1';
const LOCAL_OWNER_ID = 'local_production_workspace';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'error';
}

interface LocalStoreShape {
  config: AgencyConfig;
  officers: FieldOfficer[];
  attendanceLogs: AttendanceLog[];
  taClaims: TaClaim[];
  salesRecords: SalesRecord[];
  auditLogs: AuditLog[];
}

interface AgencyContextValue {
  user: User | null;
  authReady: boolean;
  isLocalPreview: boolean;
  loadingData: boolean;
  busyAction: boolean;
  dataError: string | null;
  signInGoogle: () => Promise<void>;
  enterLocalPreview: () => void;
  signOutWorkspace: () => Promise<void>;

  role: ViewRole;
  setRole: (role: ViewRole) => void;
  lang: AppLang;
  t: Translations;
  setLang: (next: AppLang) => void;
  toggleLang: () => void;
  selectedOfficerId: string;
  setSelectedOfficerId: (id: string) => void;

  customLogoUrl: string | null;
  setCustomLogoUrl: (url: string | null) => void;

  config: AgencyConfig;
  officers: FieldOfficer[];
  attendanceLogs: AttendanceLog[];
  taClaims: TaClaim[];
  salesRecords: SalesRecord[];
  auditLogs: AuditLog[];
  photoProofs: PhotoProofRecord[];

  // Offline Mode & Auto-Sync State
  isOnline: boolean;
  isBrowserOnline: boolean;
  simulatedOffline: boolean;
  toggleSimulatedOffline: () => void;
  offlineQueue: OfflineQueueItem[];
  pendingSyncRecordIds: Set<string>;
  isSyncingOffline: boolean;
  lastSyncedAtIso: string | null;
  syncOfflineQueue: () => Promise<void>;

  toast: ToastMessage | null;
  showToast: (text: string, tone?: 'success' | 'info' | 'error') => void;
  dismissToast: () => void;

  // Attendance Actions
  checkInOfficer: (params: {
    officerId: string;
    shiftType: ShiftType;
    locationNote: string;
    proofNote: string;
    photoProof?: CapturedPhotoPayload | null;
  }) => Promise<boolean>;
  toggleBreakOfficer: (logId: string, officerId: string) => Promise<void>;
  checkOutOfficer: (
    logId: string,
    officerId: string,
    proofNote?: string,
    photoProof?: CapturedPhotoPayload | null
  ) => Promise<boolean>;
  reviewAttendance: (
    logId: string,
    approvalStatus: ApprovalStatus,
    employerNote: string
  ) => Promise<void>;

  // GPS & TA Actions
  updateOfficerTracking: (params: {
    officerId: string;
    trackingActive: boolean;
    lastLat: number;
    lastLng: number;
    lastLocationName: string;
  }) => Promise<void>;
  submitTaClaim: (params: {
    officerId: string;
    routeTitle: string;
    stopsCount: number;
    distanceKm: number;
    ratePerKm: number;
    dailyAllowance: number;
    tollOtherAmount: number;
    waypointsSummary: string;
    lastLat: number;
    lastLng: number;
  }) => Promise<boolean>;
  reviewTaClaim: (
    claimId: string,
    status: TaStatus,
    employerNote: string
  ) => Promise<void>;
  updateAgencyRates: (taRatePerKm: number, dailyAllowanceDefault: number) => Promise<void>;

  // Sales Actions
  addSalesRecord: (params: {
    officerId: string;
    customerName: string;
    customerType: CustomerType;
    location: string;
    productType: ProductType;
    capacityKw: number;
    amountInr: number;
    stage: SaleStage;
    notes: string;
    connectionType?: SolarConnectionType;
    roofType?: SolarRoofType;
    nextFollowUpDate?: string;
    photoProof?: CapturedPhotoPayload | null;
  }) => Promise<boolean>;
  updateSalesStage: (
    saleId: string,
    stage: SaleStage,
    actorRole: 'Field Officer' | 'Employer',
    actorName: string
  ) => Promise<void>;
  updateSalesFollowUpDate: (
    saleId: string,
    nextFollowUpDate: string
  ) => Promise<void>;
  toggleVerifySale: (saleId: string, verified: boolean) => Promise<void>;

  // Team & Demo Actions
  addFieldOfficer: (params: {
    name: string;
    employeeCode: string;
    roleTitle: string;
    territory: string;
    phone: string;
    monthlyKwTarget: number;
    monthlyRevenueTarget: number;
  }) => Promise<void>;
  updateOfficerTargets: (
    officerId: string,
    monthlyKwTarget: number,
    monthlyRevenueTarget: number
  ) => Promise<void>;
  resetDemoData: () => Promise<void>;
}

const AgencyContext = createContext<AgencyContextValue | null>(null);

function makeDefaultConfig(ownerId: string): AgencyConfig {
  return {
    ownerId,
    companyName: 'Baiswara Solar Agency',
    taRatePerKm: 3.5,
    dailyAllowanceDefault: 250,
    demoSeeded: false,
  };
}

function makeEmptyStore(ownerId: string): LocalStoreShape {
  return {
    config: makeDefaultConfig(ownerId),
    officers: [],
    attendanceLogs: [],
    taClaims: [],
    salesRecords: [],
    auditLogs: [],
  };
}

function loadLocalPreviewStore(): LocalStoreShape {
  try {
    const raw = localStorage.getItem(LOCAL_DATA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalStoreShape;
      if (parsed && Array.isArray(parsed.officers)) {
        return {
          config: parsed.config ?? makeDefaultConfig(LOCAL_OWNER_ID),
          officers: parsed.officers ?? [],
          attendanceLogs: Array.isArray(parsed.attendanceLogs) ? parsed.attendanceLogs : [],
          taClaims: Array.isArray(parsed.taClaims) ? parsed.taClaims : [],
          salesRecords: Array.isArray(parsed.salesRecords) ? parsed.salesRecords : [],
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        };
      }
    }
  } catch {
    // ignore corrupted local cache
  }
  return makeEmptyStore(LOCAL_OWNER_ID);
}

function getTimestampMillis(ts: unknown, fallbackIso?: string): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (ts && typeof ts === 'object' && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds) * 1000;
  }
  if (typeof fallbackIso === 'string' && fallbackIso) {
    const parsed = Date.parse(fallbackIso);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Date.now();
}

export const AgencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialLocalActive = (() => {
    try {
      return localStorage.getItem(LOCAL_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  })();

  const initialLocalStore = useMemo(
    () => (initialLocalActive ? loadLocalPreviewStore() : null),
    [initialLocalActive]
  );

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isLocalPreview, setIsLocalPreview] = useState<boolean>(initialLocalActive);
  const [loadingData, setLoadingData] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const actionLockRef = useRef<boolean>(false);
  const recentVisitFingerprintsRef = useRef<Map<string, number>>(new Map());
  const toastTimerRef = useRef<number | null>(null);

  const [role, setRoleState] = useState<ViewRole>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_ROLE_KEY);
      if (saved === 'officer') return 'officer';
      if (saved === 'employer') return 'employer';
      return 'employer';
    } catch {
      return 'employer';
    }
  });

  const setRole = useCallback((next: ViewRole) => {
    setRoleState(next);
    try {
      localStorage.setItem(ACTIVE_ROLE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const [officerLang, setOfficerLang] = useState<AppLang>(() => {
    try {
      const saved = localStorage.getItem(OFFICER_LANG_KEY);
      return saved === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });
  const [employerLang, setEmployerLang] = useState<AppLang>(() => {
    try {
      const saved = localStorage.getItem(EMPLOYER_LANG_KEY);
      return saved === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });

  const [selectedOfficerId, setSelectedOfficerIdState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(SELECTED_OFFICER_KEY);
      if (saved) return saved;
    } catch {
      // ignore
    }
    return initialLocalStore?.officers[0]?.id ?? '';
  });

  const setSelectedOfficerId = useCallback((id: string) => {
    setSelectedOfficerIdState(id);
    try {
      localStorage.setItem(SELECTED_OFFICER_KEY, id);
    } catch {
      // ignore
    }
  }, []);

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const lang: AppLang = role === 'employer' ? employerLang : officerLang;
  const t: Translations = DICTIONARY[lang];

  const setLang = useCallback(
    (next: AppLang) => {
      if (role === 'employer') {
        setEmployerLang(next);
        try {
          localStorage.setItem(EMPLOYER_LANG_KEY, next);
        } catch {
          // ignore
        }
      } else {
        setOfficerLang(next);
        try {
          localStorage.setItem(OFFICER_LANG_KEY, next);
        } catch {
          // ignore
        }
      }
    },
    [role]
  );

  const toggleLang = useCallback(() => {
    setLang(lang === 'en' ? 'hi' : 'en');
  }, [lang, setLang]);

  const [customLogoUrl, setCustomLogoState] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LOGO_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const [config, setConfig] = useState<AgencyConfig>(
    () => initialLocalStore?.config ?? makeDefaultConfig(LOCAL_OWNER_ID)
  );
  const [officers, setOfficers] = useState<FieldOfficer[]>(
    () => initialLocalStore?.officers ?? []
  );
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLog[]>(
    () => initialLocalStore?.attendanceLogs ?? []
  );
  const [taClaims, setTaClaims] = useState<TaClaim[]>(
    () => initialLocalStore?.taClaims ?? []
  );
  const [salesRecords, setSalesRecords] = useState<SalesRecord[]>(
    () => initialLocalStore?.salesRecords ?? []
  );
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(
    () => initialLocalStore?.auditLogs ?? []
  );
  const [photoProofs, setPhotoProofs] = useState<PhotoProofRecord[]>(() =>
    loadStoredPhotoProofs()
  );

  // Offline connectivity + sync queue state
  const [isBrowserOnline, setIsBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [simulatedOffline, setSimulatedOffline] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIM_OFFLINE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as OfflineQueueItem[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [isSyncingOffline, setIsSyncingOffline] = useState(false);
  const [lastSyncedAtIso, setLastSyncedAtIso] = useState<string | null>(() =>
    new Date().toISOString()
  );
  const syncingRef = useRef<boolean>(false);

  const isOnline = isBrowserOnline && !simulatedOffline;

  const pendingSyncRecordIds = useMemo(
    () => new Set(offlineQueue.map((item) => item.recordId)),
    [offlineQueue]
  );

  const enqueueOfflineItem = useCallback(
    (item: Omit<OfflineQueueItem, 'id' | 'createdAtIso'>) => {
      const entry: OfflineQueueItem = {
        ...item,
        id: sanitizeId(`offq_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`),
        createdAtIso: new Date().toISOString(),
      };
      setOfflineQueue((prev) => [...prev, entry]);
    },
    []
  );

  const recordPhotoProof = useCallback(
    (
      officerId: string,
      officerName: string,
      recordId: string,
      context: PhotoProofContext,
      photo: CapturedPhotoPayload | null | undefined,
      offlineCaptured: boolean
    ): PhotoProofRecord | null => {
      if (!photo || !photo.dataUrl) return null;
      const rec: PhotoProofRecord = {
        id: sanitizeId(`ph_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`),
        officerId,
        officerName,
        recordId,
        context,
        proofType: photo.proofType,
        dataUrl: photo.dataUrl,
        capturedAtIso: photo.capturedAtIso,
        lat: photo.lat,
        lng: photo.lng,
        locationLabel: photo.locationLabel,
        offlineCaptured,
      };
      setPhotoProofs((prev) => {
        const next = [rec, ...prev].slice(0, 32);
        saveStoredPhotoProofs(next);
        return next;
      });
      return rec;
    },
    []
  );

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (text: string, tone: 'success' | 'info' | 'error' = 'success') => {
      const id = Date.now();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id, text, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast((prev) => (prev && prev.id === id ? null : prev));
        toastTimerRef.current = null;
      }, 4000);
    },
    []
  );

  const setCustomLogoUrl = useCallback((url: string | null) => {
    setCustomLogoState(url);
    try {
      if (url) {
        localStorage.setItem(LOGO_STORAGE_KEY, url);
      } else {
        localStorage.removeItem(LOGO_STORAGE_KEY);
      }
    } catch {
      // ignore storage quota errors
    }
  }, []);

  // Persist local preview mode changes to localStorage
  const persistLocalState = useCallback((next: Partial<LocalStoreShape>) => {
    setConfig((prevConfig) => {
      const mergedConfig = next.config ?? prevConfig;
      return mergedConfig;
    });
    if (next.officers) setOfficers(next.officers);
    if (next.attendanceLogs) setAttendanceLogs(next.attendanceLogs);
    if (next.taClaims) setTaClaims(next.taClaims);
    if (next.salesRecords) setSalesRecords(next.salesRecords);
    if (next.auditLogs) setAuditLogs(next.auditLogs);
  }, []);

  useEffect(() => {
    if (!isLocalPreview || user) return;
    try {
      const payload: LocalStoreShape = {
        config,
        officers,
        attendanceLogs,
        taClaims,
        salesRecords,
        auditLogs,
      };
      localStorage.setItem(LOCAL_DATA_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }, [isLocalPreview, user, config, officers, attendanceLogs, taClaims, salesRecords, auditLogs]);

  // Persist offline queue in localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(offlineQueue));
    } catch {
      // ignore storage errors
    }
  }, [offlineQueue]);

  // Listen to real browser online / offline events
  useEffect(() => {
    const handleOnline = () => setIsBrowserOnline(true);
    const handleOffline = () => setIsBrowserOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Ensure selectedOfficerId stays valid whenever officers load or are cleared
  useEffect(() => {
    if (officers.length === 0) {
      if (selectedOfficerId !== '') {
        setSelectedOfficerId('');
      }
      return;
    }
    if (!officers.some((o) => o.id === selectedOfficerId)) {
      setSelectedOfficerId(officers[0].id);
    }
  }, [officers, selectedOfficerId, setSelectedOfficerId]);

  // Firebase Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        setIsLocalPreview(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Helper: Initialize clean production Agency Config document in Firestore (zero sample/dummy records)
  const initializeFirestoreConfig = useCallback(async (ownerUid: string) => {
    const cfgRef = doc(db, 'agencyConfigs', ownerUid);
    try {
      await setDoc(cfgRef, {
        ownerId: ownerUid,
        companyName: 'Baiswara Solar Agency',
        taRatePerKm: 3.5,
        dailyAllowanceDefault: 250,
        demoSeeded: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `agencyConfigs/${ownerUid}`);
    }
  }, []);

  // Firestore real-time subscriptions gated on authReady && user.uid
  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) return;

    let cancelled = false;
    setLoadingData(true);
    setDataError(null);

    const bootstrapAndSubscribe = async () => {
      try {
        const cfgRef = doc(db, 'agencyConfigs', uid);
        const cfgSnap = await getDoc(cfgRef);
        if (!cfgSnap.exists() && !cancelled) {
          await initializeFirestoreConfig(uid);
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Unable to connect to Firestore.';
          setDataError(msg);
          setLoadingData(false);
        }
        return;
      }

      if (cancelled) return;

      const unsubCfg = onSnapshot(
        doc(db, 'agencyConfigs', uid),
        (snap) => {
          if (snap.exists()) {
            setConfig(snap.data() as AgencyConfig);
          }
        },
        (error) => {
          setDataError(error.message);
          handleFirestoreError(error, OperationType.GET, `agencyConfigs/${uid}`);
        }
      );

      const unsubOfficers = onSnapshot(
        query(collection(db, 'officers'), where('ownerId', '==', uid), limit(100)),
        (snap) => {
          const rows = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<FieldOfficer, 'id'>) }))
            .sort((a, b) => a.employeeCode.localeCompare(b.employeeCode));
          setOfficers(rows);
          setLoadingData(false);
        },
        (error) => {
          setDataError(error.message);
          setLoadingData(false);
          handleFirestoreError(error, OperationType.LIST, 'officers');
        }
      );

      const unsubAttendance = onSnapshot(
        query(collection(db, 'attendanceLogs'), where('ownerId', '==', uid), limit(100)),
        (snap) => {
          const rows = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceLog, 'id'>) }))
            .sort((a, b) => b.checkInIso.localeCompare(a.checkInIso));
          setAttendanceLogs(rows);
        },
        (error) => {
          setDataError(error.message);
          handleFirestoreError(error, OperationType.LIST, 'attendanceLogs');
        }
      );

      const unsubTa = onSnapshot(
        query(collection(db, 'taClaims'), where('ownerId', '==', uid), limit(100)),
        (snap) => {
          const rows = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<TaClaim, 'id'>) }))
            .sort((a, b) => {
              const dateCmp = b.dateKey.localeCompare(a.dateKey);
              if (dateCmp !== 0) return dateCmp;
              return getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt);
            });
          setTaClaims(rows);
        },
        (error) => {
          setDataError(error.message);
          handleFirestoreError(error, OperationType.LIST, 'taClaims');
        }
      );

      const unsubSales = onSnapshot(
        query(collection(db, 'salesRecords'), where('ownerId', '==', uid), limit(100)),
        (snap) => {
          const rows = snap.docs
            .map((d) => {
              const raw = d.data() as Omit<SalesRecord, 'id'>;
              const meta = extractSolarLeadMeta(raw);
              return {
                id: d.id,
                ...raw,
                connectionType: meta.connectionType,
                roofType: meta.roofType,
                nextFollowUpDate: meta.nextFollowUpDate || undefined,
              };
            })
            .sort((a, b) => {
              const dateCmp = b.dateKey.localeCompare(a.dateKey);
              if (dateCmp !== 0) return dateCmp;
              return getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt);
            });
          setSalesRecords(rows);
        },
        (error) => {
          setDataError(error.message);
          handleFirestoreError(error, OperationType.LIST, 'salesRecords');
        }
      );

      const unsubAudit = onSnapshot(
        query(collection(db, 'auditLogs'), where('ownerId', '==', uid), limit(100)),
        (snap) => {
          const rows = snap.docs
            .map((d) => {
              const data = d.data() as Omit<AuditLog, 'id'>;
              const millis = getTimestampMillis(data.createdAt);
              return {
                id: d.id,
                ...data,
                createdAtIso: new Date(millis).toISOString(),
              };
            })
            .sort(
              (a, b) =>
                getTimestampMillis(b.createdAt, b.createdAtIso) -
                getTimestampMillis(a.createdAt, a.createdAtIso)
            );
          setAuditLogs(rows);
        },
        (error) => {
          setDataError(error.message);
          handleFirestoreError(error, OperationType.LIST, 'auditLogs');
        }
      );

      cleanupFns.push(
        unsubCfg,
        unsubOfficers,
        unsubAttendance,
        unsubTa,
        unsubSales,
        unsubAudit
      );
    };

    const cleanupFns: Array<() => void> = [];
    void bootstrapAndSubscribe();

    return () => {
      cancelled = true;
      cleanupFns.forEach((fn) => fn());
    };
  }, [authReady, uid, initializeFirestoreConfig]);

  // Helper: append audit log
  const appendAudit = useCallback(
    async (
      actorName: string,
      actorRole: 'Field Officer' | 'Employer',
      module: AuditModule,
      actionSummary: string,
      targetId: string
    ) => {
      const id = sanitizeId(`aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      const safeActor = clampStr(actorName, SCHEMA_LIMITS.NAME_MAX, 'System');
      const safeSummary = clampStr(actionSummary, SCHEMA_LIMITS.AUDIT_SUMMARY_MAX, 'Action recorded');
      const safeTarget = clampStr(targetId, 128, '');

      if (uid && isOnline) {
        try {
          await setDoc(doc(db, 'auditLogs', id), {
            ownerId: uid,
            actorName: safeActor,
            actorRole,
            module,
            actionSummary: safeSummary,
            targetId: safeTarget,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `auditLogs/${id}`);
        }
      } else {
        const entry: AuditLog = {
          id,
          ownerId: uid || LOCAL_OWNER_ID,
          actorName: safeActor,
          actorRole,
          module,
          actionSummary: safeSummary,
          targetId: safeTarget,
          createdAtIso: new Date().toISOString(),
        };
        setAuditLogs((prev) => [entry, ...prev].slice(0, 100));
      }
    },
    [uid, isOnline]
  );

  // Sync queued offline field actions automatically when internet returns
  const syncOfflineQueue = useCallback(async () => {
    if (!isOnline || syncingRef.current || offlineQueue.length === 0) return;

    syncingRef.current = true;
    setIsSyncingOffline(true);
    const itemsToSync = [...offlineQueue];

    try {
      let syncedCount = 0;
      const remaining: OfflineQueueItem[] = [];

      for (const item of itemsToSync) {
        try {
          if (uid) {
            const p = item.payload;
            if (item.action === 'check_in') {
              await setDoc(doc(db, 'attendanceLogs', item.recordId), {
                ownerId: uid,
                officerId: item.officerId,
                officerName: item.officerName,
                dateKey: String(p.dateKey || getTodayDateKey()),
                shiftType: (p.shiftType as ShiftType) || 'Field Visit',
                status: 'Checked In',
                checkInIso: String(p.checkInIso || item.createdAtIso),
                checkOutIso: '',
                durationMinutes: 0,
                locationNote: String(p.locationNote || ''),
                proofNote: String(p.proofNote || ''),
                approvalStatus: 'Pending',
                employerNote: '',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              await updateDoc(doc(db, 'officers', item.officerId), {
                activeStatus: 'Checked In',
                lastLocationName: clampStr(String(p.lastLocationName || ''), SCHEMA_LIMITS.LOCATION_MAX, 'Field Location'),
                updatedAt: serverTimestamp(),
              });
            } else if (item.action === 'check_out') {
              await updateDoc(doc(db, 'attendanceLogs', item.recordId), {
                status: 'Checked Out',
                checkOutIso: String(p.checkOutIso || item.createdAtIso),
                durationMinutes: Number(p.durationMinutes || 1),
                proofNote: String(p.proofNote || ''),
                updatedAt: serverTimestamp(),
              });
              await updateDoc(doc(db, 'officers', item.officerId), {
                activeStatus: 'Checked Out',
                trackingActive: false,
                updatedAt: serverTimestamp(),
              });
            } else if (item.action === 'toggle_break') {
              await updateDoc(doc(db, 'attendanceLogs', item.recordId), {
                status: String(p.nextStatus || 'On Break'),
                durationMinutes: Number(p.durationMinutes || 1),
                updatedAt: serverTimestamp(),
              });
              await updateDoc(doc(db, 'officers', item.officerId), {
                activeStatus: String(p.nextStatus || 'On Break'),
                updatedAt: serverTimestamp(),
              });
            } else if (item.action === 'gps_ping') {
              await updateDoc(doc(db, 'officers', item.officerId), {
                trackingActive: Boolean(p.trackingActive),
                lastLat: Number(p.lastLat || 26.1568),
                lastLng: Number(p.lastLng || 80.9682),
                lastLocationName: clampStr(String(p.lastLocationName || ''), SCHEMA_LIMITS.LOCATION_MAX, 'Field Location'),
                updatedAt: serverTimestamp(),
              });
            } else if (item.action === 'log_visit') {
              await setDoc(doc(db, 'salesRecords', item.recordId), {
                ownerId: uid,
                officerId: item.officerId,
                officerName: item.officerName,
                customerName: String(p.customerName || 'Solar Customer'),
                customerType: (p.customerType as CustomerType) || 'Residential',
                location: String(p.location || ''),
                productType: (p.productType as ProductType) || 'TOPCon',
                capacityKw: Number(p.capacityKw || 5),
                amountInr: Number(p.amountInr || 150000),
                stage: (p.stage as SaleStage) || 'Inquiry',
                dateKey: String(p.dateKey || getTodayDateKey()),
                notes: String(p.notes || ''),
                employerVerified: false,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            } else if (item.action === 'submit_ta') {
              await setDoc(doc(db, 'taClaims', item.recordId), {
                ownerId: uid,
                officerId: item.officerId,
                officerName: item.officerName,
                dateKey: String(p.dateKey || getTodayDateKey()),
                routeTitle: String(p.routeTitle || 'Offline Field Route'),
                stopsCount: Number(p.stopsCount || 1),
                distanceKm: Number(p.distanceKm || 0),
                ratePerKm: Number(p.ratePerKm || 3.5),
                travelAmount: Number(p.travelAmount || 0),
                dailyAllowance: Number(p.dailyAllowance || 0),
                tollOtherAmount: Number(p.tollOtherAmount || 0),
                totalTaAmount: Number(p.totalTaAmount || 0),
                waypointsSummary: String(p.waypointsSummary || ''),
                lastLat: Number(p.lastLat || 26.1568),
                lastLng: Number(p.lastLng || 80.9682),
                status: 'Pending',
                employerNote: '',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          }
          syncedCount += 1;
        } catch {
          remaining.push(item);
        }
      }

      // Brief smooth transition in local preview so user sees the sync feedback cleanly
      if (!uid) {
        await new Promise((resolve) => window.setTimeout(resolve, 450));
      }

      setOfflineQueue(remaining);
      const syncedNowIso = new Date().toISOString();
      setLastSyncedAtIso(syncedNowIso);

      if (syncedCount > 0) {
        setPhotoProofs((prev) => {
          const next = prev.map((ph) => ({ ...ph, offlineCaptured: false }));
          saveStoredPhotoProofs(next);
          return next;
        });

        await appendAudit(
          'Offline Auto-Sync',
          'Field Officer',
          'System',
          `Auto-synced ${syncedCount} offline field log${syncedCount > 1 ? 's' : ''} to Admin Dashboard`,
          itemsToSync[0]?.recordId || 'sync'
        );

        showToast(
          lang === 'hi'
            ? `इंटरनेट वापस आ गया! ${syncedCount} ऑफलाइन लॉग एडमिन डैशबोर्ड पर ऑटो-सिंक हो गए।`
            : `Back online! Auto-synced ${syncedCount} pending offline log${syncedCount > 1 ? 's' : ''} to Admin Dashboard.`
        );
      }
    } finally {
      syncingRef.current = false;
      setIsSyncingOffline(false);
    }
  }, [isOnline, offlineQueue, uid, lang, appendAudit, showToast]);

  // Auto-trigger sync immediately when connectivity returns
  useEffect(() => {
    if (isOnline && offlineQueue.length > 0 && !syncingRef.current) {
      void syncOfflineQueue();
    }
  }, [isOnline, offlineQueue.length, syncOfflineQueue]);

  const toggleSimulatedOffline = useCallback(() => {
    setSimulatedOffline((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIM_OFFLINE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      if (next) {
        showToast(
          lang === 'hi'
            ? 'ऑफलाइन मोड सक्रिय — सभी पंच-इन, विज़िट और GPS लॉग लोकल स्टोरेज में सुरक्षित होंगे।'
            : 'Offline Mode enabled — Punch-Ins, visits & GPS logs will save locally and auto-sync when online.',
          'info'
        );
      } else {
        showToast(
          lang === 'hi'
            ? 'इंटरनेट कनेक्शन पुनः सक्रिय — पेंडिंग लॉग ऑटो-सिंक हो रहे हैं।'
            : 'Connection restored — checking for pending offline logs to auto-sync.'
        );
      }
      return next;
    });
  }, [lang, showToast]);

  // Auth Actions
  const signInGoogle = useCallback(async () => {
    setBusyAction(true);
    setDataError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in with Google. Live Employer Cloud Sync active.');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.';
      setDataError(message);
      showToast('Sign-in cancelled or blocked. You can retry or use Local Preview.', 'error');
    } finally {
      setBusyAction(false);
    }
  }, [showToast]);

  const enterLocalPreview = useCallback(() => {
    const store = loadLocalPreviewStore();
    setConfig(store.config);
    setOfficers(store.officers);
    setAttendanceLogs(store.attendanceLogs);
    setTaClaims(store.taClaims);
    setSalesRecords(store.salesRecords);
    setAuditLogs(store.auditLogs);
    setSelectedOfficerId(store.officers[0]?.id ?? '');
    setIsLocalPreview(true);
    try {
      localStorage.setItem(LOCAL_SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }
    showToast('Loaded Baiswara S.A. FF workspace — all changes auto-saved locally.', 'info');
  }, [setSelectedOfficerId, showToast]);

  const signOutWorkspace = useCallback(async () => {
    if (user) {
      await signOut(auth);
    }
    setIsLocalPreview(false);
    try {
      localStorage.removeItem(LOCAL_SESSION_KEY);
    } catch {
      // ignore
    }
    setOfficers([]);
    setAttendanceLogs([]);
    setTaClaims([]);
    setSalesRecords([]);
    setAuditLogs([]);
    showToast('Signed out of Baiswara S.A. FF.', 'info');
  }, [user, showToast]);

  // --- INTERFACE 1: ATTENDANCE ACTIONS ---
  const checkInOfficer = useCallback(
    async ({
      officerId,
      shiftType,
      locationNote,
      proofNote,
      photoProof,
    }: {
      officerId: string;
      shiftType: ShiftType;
      locationNote: string;
      proofNote: string;
      photoProof?: CapturedPhotoPayload | null;
    }): Promise<boolean> => {
      if (actionLockRef.current) return false;
      const officer = officers.find((o) => o.id === officerId);
      if (!officer) return false;

      // Prevent duplicate Punch-In while an active shift is already open
      const existingActive = attendanceLogs.find(
        (l) =>
          l.officerId === officerId &&
          (l.status === 'Checked In' || l.status === 'On Break' || l.status === 'Late')
      );
      if (existingActive) {
        showToast(
          lang === 'hi'
            ? `${officer.name} पहले से पंच-इन हैं। दोहरा पंच-इन रोका गया।`
            : `${officer.name} is already punched in. Duplicate Punch-In prevented.`,
          'info'
        );
        return false;
      }

      actionLockRef.current = true;
      setBusyAction(true);
      const id = sanitizeId(`att_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`);
      const nowIso = new Date().toISOString();
      const dateKey = getTodayDateKey();
      const safeLocation = clampStr(
        locationNote,
        SCHEMA_LIMITS.NOTE_MAX,
        officer.lastLocationName || officer.territory
      );
      const photoSuffix = photoProof ? `Live ${photoProof.proofType} captured` : '';
      const rawProof = [proofNote.trim(), photoSuffix].filter(Boolean).join(' · ');
      const safeProof = clampStr(rawProof, SCHEMA_LIMITS.NOTE_MAX, 'Live camera Punch-In verified');
      const shortLocName = clampStr(safeLocation, SCHEMA_LIMITS.LOCATION_MAX, officer.lastLocationName);

      // Save mandatory live photo proof locally (never store base64 in Firestore)
      recordPhotoProof(officer.id, officer.name, id, 'punch_in', photoProof, !isOnline);

      try {
        if (uid && isOnline) {
          await setDoc(doc(db, 'attendanceLogs', id), {
            ownerId: uid,
            officerId: officer.id,
            officerName: officer.name,
            dateKey,
            shiftType,
            status: 'Checked In',
            checkInIso: nowIso,
            checkOutIso: '',
            durationMinutes: 0,
            locationNote: safeLocation,
            proofNote: safeProof,
            approvalStatus: 'Pending',
            employerNote: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'officers', officer.id), {
            activeStatus: 'Checked In',
            lastLocationName: shortLocName,
            updatedAt: serverTimestamp(),
          });
        } else {
          const newLog: AttendanceLog = {
            id,
            ownerId: uid || LOCAL_OWNER_ID,
            officerId: officer.id,
            officerName: officer.name,
            dateKey,
            shiftType,
            status: 'Checked In',
            checkInIso: nowIso,
            checkOutIso: '',
            durationMinutes: 0,
            locationNote: safeLocation,
            proofNote: safeProof,
            approvalStatus: 'Pending',
            employerNote: '',
          };
          setAttendanceLogs((prev) => [newLog, ...prev]);
          setOfficers((prev) =>
            prev.map((o) =>
              o.id === officer.id
                ? { ...o, activeStatus: 'Checked In', lastLocationName: shortLocName }
                : o
            )
          );

          if (!isOnline) {
            enqueueOfflineItem({
              action: 'check_in',
              officerId: officer.id,
              officerName: officer.name,
              recordId: id,
              summary: `Punch-In (${shiftType}) at ${shortLocName}`,
              payload: {
                dateKey,
                shiftType,
                checkInIso: nowIso,
                locationNote: safeLocation,
                proofNote: safeProof,
                lastLocationName: shortLocName,
              },
            });
          }
        }

        await appendAudit(
          officer.name,
          'Field Officer',
          'Attendance',
          `${!isOnline ? '[Offline] ' : ''}Punched in (${shiftType}) with live ${photoProof?.proofType || 'camera'} proof at ${safeLocation}`,
          id
        );
        showToast(
          !isOnline
            ? lang === 'hi'
              ? `${officer.name} का पंच-इन ऑफलाइन सेव हुआ — इंटरनेट आने पर ऑटो-सिंक होगा।`
              : `${officer.name}'s Punch-In saved offline — will auto-sync when online.`
            : lang === 'hi'
            ? `${officer.name} का काम शुरू (पंच-इन) हो गया — फोटो प्रूफ सहित लाइव सिंक!`
            : `${officer.name} punched in with live photo proof — synced to Admin!`,
          !isOnline ? 'info' : 'success'
        );
        return true;
      } catch (error) {
        if (uid && isOnline) handleFirestoreError(error, OperationType.CREATE, `attendanceLogs/${id}`);
        return false;
      } finally {
        actionLockRef.current = false;
        setBusyAction(false);
      }
    },
    [officers, attendanceLogs, uid, isOnline, lang, recordPhotoProof, enqueueOfflineItem, appendAudit, showToast]
  );

  const toggleBreakOfficer = useCallback(
    async (logId: string, officerId: string) => {
      const log = attendanceLogs.find((l) => l.id === logId);
      const officer = officers.find((o) => o.id === officerId);
      if (!log || !officer || log.status === 'Checked Out') return;

      const nextStatus = log.status === 'On Break' ? 'Checked In' : 'On Break';
      const elapsedMins = Math.max(
        1,
        Math.round((Date.now() - Date.parse(log.checkInIso)) / 60000)
      );

      setBusyAction(true);
      try {
        if (uid && isOnline) {
          await updateDoc(doc(db, 'attendanceLogs', logId), {
            status: nextStatus,
            durationMinutes: clampNum(elapsedMins, 0, 1440, log.durationMinutes),
            updatedAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'officers', officerId), {
            activeStatus: nextStatus,
            updatedAt: serverTimestamp(),
          });
        } else {
          setAttendanceLogs((prev) =>
            prev.map((l) =>
              l.id === logId ? { ...l, status: nextStatus, durationMinutes: elapsedMins } : l
            )
          );
          setOfficers((prev) =>
            prev.map((o) => (o.id === officerId ? { ...o, activeStatus: nextStatus } : o))
          );
          if (!isOnline) {
            enqueueOfflineItem({
              action: 'toggle_break',
              officerId,
              officerName: officer.name,
              recordId: logId,
              summary: nextStatus === 'On Break' ? 'Started shift break' : 'Resumed active shift',
              payload: { nextStatus, durationMinutes: elapsedMins },
            });
          }
        }

        await appendAudit(
          officer.name,
          'Field Officer',
          'Attendance',
          nextStatus === 'On Break' ? 'Started shift break' : 'Resumed active field shift',
          logId
        );
        showToast(
          nextStatus === 'On Break'
            ? `${officer.name} marked On Break${!isOnline ? ' (saved offline)' : ''}.`
            : `${officer.name} resumed active duty${!isOnline ? ' (saved offline)' : ''}.`,
          !isOnline ? 'info' : 'success'
        );
      } catch (error) {
        if (uid && isOnline) handleFirestoreError(error, OperationType.UPDATE, `attendanceLogs/${logId}`);
      } finally {
        setBusyAction(false);
      }
    },
    [attendanceLogs, officers, uid, isOnline, enqueueOfflineItem, appendAudit, showToast]
  );

  const checkOutOfficer = useCallback(
    async (
      logId: string,
      officerId: string,
      proofNote?: string,
      photoProof?: CapturedPhotoPayload | null
    ): Promise<boolean> => {
      if (actionLockRef.current) return false;
      const log = attendanceLogs.find((l) => l.id === logId);
      const officer = officers.find((o) => o.id === officerId);
      if (!log || !officer || log.status === 'Checked Out') return false;

      const nowIso = new Date().toISOString();
      const elapsedMins = clampNum(
        Math.round((Date.now() - Date.parse(log.checkInIso)) / 60000),
        1,
        1440,
        log.durationMinutes || 1
      );
      const photoSuffix = photoProof ? `Punch-Out ${photoProof.proofType} captured` : '';
      const mergedProof = [proofNote?.trim(), photoSuffix].filter(Boolean).join(' · ');
      const finalProof = mergedProof
        ? clampStr(mergedProof, SCHEMA_LIMITS.NOTE_MAX, log.proofNote)
        : log.proofNote;

      recordPhotoProof(officer.id, officer.name, logId, 'punch_out', photoProof, !isOnline);

      actionLockRef.current = true;
      setBusyAction(true);
      try {
        if (uid && isOnline) {
          await updateDoc(doc(db, 'attendanceLogs', logId), {
            status: 'Checked Out',
            checkOutIso: nowIso,
            durationMinutes: elapsedMins,
            proofNote: finalProof,
            updatedAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'officers', officerId), {
            activeStatus: 'Checked Out',
            trackingActive: false,
            updatedAt: serverTimestamp(),
          });
        } else {
          setAttendanceLogs((prev) =>
            prev.map((l) =>
              l.id === logId
                ? {
                    ...l,
                    status: 'Checked Out',
                    checkOutIso: nowIso,
                    durationMinutes: elapsedMins,
                    proofNote: finalProof,
                  }
                : l
            )
          );
          setOfficers((prev) =>
            prev.map((o) =>
              o.id === officerId
                ? { ...o, activeStatus: 'Checked Out', trackingActive: false }
                : o
            )
          );
          if (!isOnline) {
            enqueueOfflineItem({
              action: 'check_out',
              officerId,
              officerName: officer.name,
              recordId: logId,
              summary: `Punch-Out after ${elapsedMins} mins`,
              payload: {
                checkOutIso: nowIso,
                durationMinutes: elapsedMins,
                proofNote: finalProof,
              },
            });
          }
        }

        await appendAudit(
          officer.name,
          'Field Officer',
          'Attendance',
          `${!isOnline ? '[Offline] ' : ''}Punched out after ${elapsedMins} mins shift with live ${photoProof?.proofType || 'camera'} proof`,
          logId
        );
        showToast(
          !isOnline
            ? lang === 'hi'
              ? `${officer.name} का पंच-आउट ऑफलाइन सेव हुआ — इंटरनेट आने पर ऑटो-सिंक होगा।`
              : `${officer.name}'s Punch-Out saved offline — will auto-sync when online.`
            : lang === 'hi'
            ? `${officer.name} का पंच-आउट पूरा हुआ — फोटो प्रूफ एडमिन को सिंक किया गया।`
            : `${officer.name} punched out with live photo proof — synced to Admin.`,
          !isOnline ? 'info' : 'success'
        );
        return true;
      } catch (error) {
        if (uid && isOnline) handleFirestoreError(error, OperationType.UPDATE, `attendanceLogs/${logId}`);
        return false;
      } finally {
        actionLockRef.current = false;
        setBusyAction(false);
      }
    },
    [attendanceLogs, officers, uid, isOnline, lang, recordPhotoProof, enqueueOfflineItem, appendAudit, showToast]
  );

  const reviewAttendance = useCallback(
    async (logId: string, approvalStatus: ApprovalStatus, employerNote: string) => {
      const log = attendanceLogs.find((l) => l.id === logId);
      if (!log) return;
      const safeNote = clampStr(employerNote, SCHEMA_LIMITS.NOTE_MAX, '');

      setBusyAction(true);
      try {
        if (uid) {
          await updateDoc(doc(db, 'attendanceLogs', logId), {
            approvalStatus,
            employerNote: safeNote,
            updatedAt: serverTimestamp(),
          });
        } else {
          setAttendanceLogs((prev) =>
            prev.map((l) =>
              l.id === logId ? { ...l, approvalStatus, employerNote: safeNote } : l
            )
          );
        }

        await appendAudit(
          'Employer Admin',
          'Employer',
          'Attendance',
          `Marked ${log.officerName}'s ${log.dateKey} attendance as ${approvalStatus}`,
          logId
        );
        showToast(`Attendance marked ${approvalStatus}.`);
      } catch (error) {
        if (uid) handleFirestoreError(error, OperationType.UPDATE, `attendanceLogs/${logId}`);
      } finally {
        setBusyAction(false);
      }
    },
    [attendanceLogs, uid, appendAudit, showToast]
  );

  // --- INTERFACE 2: GPS & TA ACTIONS ---
  const updateOfficerTracking = useCallback(
    async ({
      officerId,
      trackingActive,
      lastLat,
      lastLng,
      lastLocationName,
    }: {
      officerId: string;
      trackingActive: boolean;
      lastLat: number;
      lastLng: number;
      lastLocationName: string;
    }) => {
      const officer = officers.find((o) => o.id === officerId);
      if (!officer) return;

      const safeLat = clampNum(lastLat, -90, 90, officer.lastLat);
      const safeLng = clampNum(lastLng, -180, 180, officer.lastLng);
      const safeLoc = clampStr(
        lastLocationName,
        SCHEMA_LIMITS.LOCATION_MAX,
        officer.lastLocationName
      );

      setBusyAction(true);
      try {
        if (uid && isOnline) {
          await updateDoc(doc(db, 'officers', officerId), {
            trackingActive,
            lastLat: safeLat,
            lastLng: safeLng,
            lastLocationName: safeLoc,
            updatedAt: serverTimestamp(),
          });
        } else {
          setOfficers((prev) =>
            prev.map((o) =>
              o.id === officerId
                ? {
                    ...o,
                    trackingActive,
                    lastLat: safeLat,
                    lastLng: safeLng,
                    lastLocationName: safeLoc,
                  }
                : o
            )
          );
          if (!isOnline) {
            enqueueOfflineItem({
              action: 'gps_ping',
              officerId,
              officerName: officer.name,
              recordId: officerId,
              summary: `GPS ping at ${safeLoc} (${safeLat.toFixed(3)}, ${safeLng.toFixed(3)})`,
              payload: {
                trackingActive,
                lastLat: safeLat,
                lastLng: safeLng,
                lastLocationName: safeLoc,
              },
            });
          }
        }

        await appendAudit(
          officer.name,
          'Field Officer',
          'GPS & TA',
          `${!isOnline ? '[Offline] ' : ''}${
            trackingActive
              ? `GPS ping logged at ${safeLoc} (${safeLat.toFixed(4)}, ${safeLng.toFixed(4)})`
              : `Paused live GPS tracking at ${safeLoc}`
          }`,
          officerId
        );
      } catch (error) {
        if (uid && isOnline) handleFirestoreError(error, OperationType.UPDATE, `officers/${officerId}`);
      } finally {
        setBusyAction(false);
      }
    },
    [officers, uid, isOnline, enqueueOfflineItem, appendAudit]
  );

  const submitTaClaim = useCallback(
    async (params: {
      officerId: string;
      routeTitle: string;
      stopsCount: number;
      distanceKm: number;
      ratePerKm: number;
      dailyAllowance: number;
      tollOtherAmount: number;
      waypointsSummary: string;
      lastLat: number;
      lastLng: number;
    }): Promise<boolean> => {
      if (actionLockRef.current) return false;
      const officer = officers.find((o) => o.id === params.officerId);
      if (!officer) return false;

      const id = sanitizeId(`ta_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`);
      const distanceKm = Math.round(clampNum(params.distanceKm, 0, 2000, 0) * 10) / 10;
      const ratePerKm = Math.round(clampNum(params.ratePerKm, 0.5, 50, 3.5) * 100) / 100;
      const travelAmount = Math.round(distanceKm * ratePerKm * 100) / 100;
      const dailyAllowance = Math.round(clampNum(params.dailyAllowance, 0, 10000, 0) * 100) / 100;
      const tollOtherAmount = Math.round(clampNum(params.tollOtherAmount, 0, 20000, 0) * 100) / 100;
      const totalTaAmount = Math.round((travelAmount + dailyAllowance + tollOtherAmount) * 100) / 100;
      const stopsCount = Math.round(clampNum(params.stopsCount, 1, 50, 1));
      const routeTitle = clampStr(
        params.routeTitle,
        SCHEMA_LIMITS.ROUTE_TITLE_MAX,
        'Field Solar Visit Route'
      );
      const waypointsSummary = clampStr(params.waypointsSummary, SCHEMA_LIMITS.WAYPOINTS_MAX, '');
      const lastLat = clampNum(params.lastLat, -90, 90, officer.lastLat);
      const lastLng = clampNum(params.lastLng, -180, 180, officer.lastLng);
      const dateKey = getTodayDateKey();

      // Prevent overlapping / duplicate TA claims on the same day with identical route & distance
      const overlappingClaim = taClaims.find(
        (c) =>
          c.officerId === officer.id &&
          c.dateKey === dateKey &&
          c.status !== 'Queried' &&
          Math.abs(c.distanceKm - distanceKm) < 0.2 &&
          c.routeTitle.trim().toLowerCase() === routeTitle.trim().toLowerCase()
      );
      if (overlappingClaim) {
        showToast(
          lang === 'hi'
            ? 'इस रूट और दूरी का TA दावा आज पहले से जमा है। डुप्लिकेट दावा रोका गया।'
            : 'An identical TA claim for today is already submitted. Overlapping claim prevented.',
          'info'
        );
        return false;
      }

      actionLockRef.current = true;
      setBusyAction(true);
      try {
        if (uid && isOnline) {
          await setDoc(doc(db, 'taClaims', id), {
            ownerId: uid,
            officerId: officer.id,
            officerName: officer.name,
            dateKey,
            routeTitle,
            stopsCount,
            distanceKm,
            ratePerKm,
            travelAmount,
            dailyAllowance,
            tollOtherAmount,
            totalTaAmount,
            waypointsSummary,
            lastLat,
            lastLng,
            status: 'Pending',
            employerNote: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const claim: TaClaim = {
            id,
            ownerId: uid || LOCAL_OWNER_ID,
            officerId: officer.id,
            officerName: officer.name,
            dateKey,
            routeTitle,
            stopsCount,
            distanceKm,
            ratePerKm,
            travelAmount,
            dailyAllowance,
            tollOtherAmount,
            totalTaAmount,
            waypointsSummary,
            lastLat,
            lastLng,
            status: 'Pending',
            employerNote: '',
          };
          setTaClaims((prev) => [claim, ...prev]);
          if (!isOnline) {
            enqueueOfflineItem({
              action: 'submit_ta',
              officerId: officer.id,
              officerName: officer.name,
              recordId: id,
              summary: `TA Claim ₹${totalTaAmount.toFixed(2)} (${distanceKm} km)`,
              payload: {
                dateKey,
                routeTitle,
                stopsCount,
                distanceKm,
                ratePerKm,
                travelAmount,
                dailyAllowance,
                tollOtherAmount,
                totalTaAmount,
                waypointsSummary,
                lastLat,
                lastLng,
              },
            });
          }
        }

        await appendAudit(
          officer.name,
          'Field Officer',
          'GPS & TA',
          `${!isOnline ? '[Offline] ' : ''}Submitted TA claim of ₹${totalTaAmount.toFixed(2)} (${distanceKm} km · ${routeTitle})`,
          id
        );
        showToast(
          !isOnline
            ? lang === 'hi'
              ? `₹${totalTaAmount.toFixed(2)} का TA दावा ऑफलाइन सेव हुआ — इंटरनेट आने पर ऑटो-सिंक होगा।`
              : `TA claim of ₹${totalTaAmount.toFixed(2)} saved offline — will auto-sync when online.`
            : lang === 'hi'
            ? `₹${totalTaAmount.toFixed(2)} का TA दावा एडमिन स्वीकृति के लिए भेजा गया!`
            : `TA claim of ₹${totalTaAmount.toFixed(2)} sent to Admin for approval!`,
          !isOnline ? 'info' : 'success'
        );
        return true;
      } catch (error) {
        if (uid && isOnline) handleFirestoreError(error, OperationType.CREATE, `taClaims/${id}`);
        return false;
      } finally {
        actionLockRef.current = false;
        setBusyAction(false);
      }
    },
    [officers, taClaims, uid, isOnline, lang, enqueueOfflineItem, appendAudit, showToast]
  );

  const reviewTaClaim = useCallback(
    async (claimId: string, status: TaStatus, employerNote: string) => {
      const claim = taClaims.find((c) => c.id === claimId);
      if (!claim) return;
      const safeNote = clampStr(employerNote, SCHEMA_LIMITS.NOTE_MAX, '');

      setBusyAction(true);
      try {
        if (uid) {
          await updateDoc(doc(db, 'taClaims', claimId), {
            status,
            employerNote: safeNote,
            updatedAt: serverTimestamp(),
          });
        } else {
          setTaClaims((prev) =>
            prev.map((c) => (c.id === claimId ? { ...c, status, employerNote: safeNote } : c))
          );
        }

        await appendAudit(
          'Employer Admin',
          'Employer',
          'GPS & TA',
          `Updated ${claim.officerName}'s TA claim (₹${claim.totalTaAmount.toFixed(2)}) to ${status}`,
          claimId
        );
        showToast(`TA claim marked ${status}.`);
      } catch (error) {
        if (uid) handleFirestoreError(error, OperationType.UPDATE, `taClaims/${claimId}`);
      } finally {
        setBusyAction(false);
      }
    },
    [taClaims, uid, appendAudit, showToast]
  );

  const updateAgencyRates = useCallback(
    async (taRatePerKm: number, dailyAllowanceDefault: number) => {
      const safeRate = Math.round(clampNum(taRatePerKm, 0.5, 50, 3.5) * 100) / 100;
      const safeDaily = Math.round(clampNum(dailyAllowanceDefault, 0, 5000, 250));

      setBusyAction(true);
      try {
        if (uid) {
          await updateDoc(doc(db, 'agencyConfigs', uid), {
            taRatePerKm: safeRate,
            dailyAllowanceDefault: safeDaily,
            updatedAt: serverTimestamp(),
          });
        } else {
          setConfig((prev) => ({
            ...prev,
            taRatePerKm: safeRate,
            dailyAllowanceDefault: safeDaily,
          }));
        }

        await appendAudit(
          'Employer Admin',
          'Employer',
          'GPS & TA',
          `Updated standard TA rate to ₹${safeRate.toFixed(2)}/km and daily allowance to ₹${safeDaily}`,
          uid || LOCAL_OWNER_ID
        );
        showToast(`TA policy updated: ₹${safeRate.toFixed(2)}/km + ₹${safeDaily} DA.`);
      } catch (error) {
        if (uid) handleFirestoreError(error, OperationType.UPDATE, `agencyConfigs/${uid}`);
      } finally {
        setBusyAction(false);
      }
    },
    [uid, appendAudit, showToast]
  );

  // --- INTERFACE 3: SALES ACTIONS ---
  const addSalesRecord = useCallback(
    async (params: {
      officerId: string;
      customerName: string;
      customerType: CustomerType;
      location: string;
      productType: ProductType;
      capacityKw: number;
      amountInr: number;
      stage: SaleStage;
      notes: string;
      connectionType?: SolarConnectionType;
      roofType?: SolarRoofType;
      nextFollowUpDate?: string;
      photoProof?: CapturedPhotoPayload | null;
    }): Promise<boolean> => {
      if (actionLockRef.current) return false;
      const officer = officers.find((o) => o.id === params.officerId);
      if (!officer) return false;

      const id = sanitizeId(`sale_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`);
      const customerName = clampStr(params.customerName, SCHEMA_LIMITS.CUSTOMER_MAX, 'Solar Customer');
      const location = clampStr(params.location, SCHEMA_LIMITS.CUSTOMER_MAX, officer.territory);
      const capacityKw = Math.round(clampNum(params.capacityKw, 0.5, 5000, 5) * 10) / 10;
      const amountInr = Math.round(clampNum(params.amountInr, 1000, 500000000, 150000));
      const connectionType: SolarConnectionType = params.connectionType ?? 'On-Grid';
      const roofType: SolarRoofType = params.roofType ?? 'RCC';
      const nextFollowUpDate =
        params.nextFollowUpDate && SCHEMA_LIMITS.DATE_KEY_PATTERN.test(params.nextFollowUpDate)
          ? params.nextFollowUpDate
          : '';
      const photoNoteTag = params.photoProof ? `Live ${params.photoProof.proofType} attached` : '';
      const rawNotes = [params.notes.trim(), photoNoteTag].filter(Boolean).join(' · ');
      const notes = encodeSolarMetaIntoNotes(rawNotes, {
        connectionType,
        roofType,
        nextFollowUpDate,
      });
      const dateKey = getTodayDateKey();

      // Prevent duplicate client visit log on same day for identical client + capacity + stage
      const fingerprint = `${officer.id}|${customerName.trim().toLowerCase()}|${dateKey}|${capacityKw}|${params.stage}`;
      const lastLoggedAt = recentVisitFingerprintsRef.current.get(fingerprint) ?? 0;
      const duplicateInRecords = salesRecords.some(
        (s) =>
          s.officerId === officer.id &&
          s.dateKey === dateKey &&
          s.customerName.trim().toLowerCase() === customerName.trim().toLowerCase() &&
          s.capacityKw === capacityKw &&
          s.stage === params.stage
      );
      if (Date.now() - lastLoggedAt < 60000 || duplicateInRecords) {
        showToast(
          lang === 'hi'
            ? `${customerName} के लिए यह विज़िट आज पहले ही दर्ज है। डुप्लिकेट लॉग रोका गया।`
            : `This visit for ${customerName} (${capacityKw} kW) is already logged today. Duplicate prevented.`,
          'info'
        );
        return false;
      }

      // Save mandatory live site photo locally
      recordPhotoProof(officer.id, officer.name, id, 'client_visit', params.photoProof, !isOnline);

      actionLockRef.current = true;
      setBusyAction(true);
      try {
        if (uid && isOnline) {
          await setDoc(doc(db, 'salesRecords', id), {
            ownerId: uid,
            officerId: officer.id,
            officerName: officer.name,
            customerName,
            customerType: params.customerType,
            location,
            productType: params.productType,
            capacityKw,
            amountInr,
            stage: params.stage,
            dateKey,
            notes,
            employerVerified: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const rec: SalesRecord = {
            id,
            ownerId: uid || LOCAL_OWNER_ID,
            officerId: officer.id,
            officerName: officer.name,
            customerName,
            customerType: params.customerType,
            location,
            productType: params.productType,
            capacityKw,
            amountInr,
            stage: params.stage,
            dateKey,
            notes,
            connectionType,
            roofType,
            nextFollowUpDate: nextFollowUpDate || undefined,
            employerVerified: false,
          };
          setSalesRecords((prev) => [rec, ...prev]);

          if (!isOnline) {
            enqueueOfflineItem({
              action: 'log_visit',
              officerId: officer.id,
              officerName: officer.name,
              recordId: id,
              summary: `Client Visit: ${customerName} (${capacityKw} kW · ${connectionType})`,
              payload: {
                customerName,
                customerType: params.customerType,
                location,
                productType: params.productType,
                capacityKw,
                amountInr,
                stage: params.stage,
                dateKey,
                notes,
              },
            });
          }
        }

        recentVisitFingerprintsRef.current.set(fingerprint, Date.now());
        await appendAudit(
          officer.name,
          'Field Officer',
          'Sales',
          `${!isOnline ? '[Offline] ' : ''}Logged ${capacityKw} kW ${params.productType} (${params.stage}) for ${customerName} with live ${params.photoProof?.proofType || 'site'} photo`,
          id
        );
        showToast(
          !isOnline
            ? lang === 'hi'
              ? `${customerName} की विज़िट ऑफलाइन सेव हुई — इंटरनेट आने पर ऑटो-सिंक होगी।`
              : `Visit for ${customerName} saved offline — will auto-sync when online.`
            : lang === 'hi'
            ? `${customerName} (${capacityKw} kW) की क्लाइंट विज़िट फोटो प्रूफ सहित सेव हो गई!`
            : `Client visit logged for ${customerName} (${capacityKw} kW) with live photo proof!`,
          !isOnline ? 'info' : 'success'
        );
        return true;
      } catch (error) {
        if (uid && isOnline) handleFirestoreError(error, OperationType.CREATE, `salesRecords/${id}`);
        return false;
      } finally {
        actionLockRef.current = false;
        setBusyAction(false);
      }
    },
    [officers, salesRecords, uid, isOnline, lang, recordPhotoProof, enqueueOfflineItem, appendAudit, showToast]
  );

  const updateSalesStage = useCallback(
    async (
      saleId: string,
      stage: SaleStage,
      actorRole: 'Field Officer' | 'Employer',
      actorName: string
    ) => {
      const sale = salesRecords.find((s) => s.id === saleId);
      if (!sale) return;

      setBusyAction(true);
      try {
        if (uid) {
          await updateDoc(doc(db, 'salesRecords', saleId), {
            stage,
            updatedAt: serverTimestamp(),
          });
        } else {
          setSalesRecords((prev) => prev.map((s) => (s.id === saleId ? { ...s, stage } : s)));
        }

        await appendAudit(
          actorName,
          actorRole,
          'Sales',
          `Moved ${sale.customerName} (${sale.capacityKw} kW) to ${stage}`,
          saleId
        );
        showToast(`Deal stage updated to ${stage}.`);
      } catch (error) {
        if (uid) handleFirestoreError(error, OperationType.UPDATE, `salesRecords/${saleId}`);
      } finally {
        setBusyAction(false);
      }
    },
    [salesRecords, uid, appendAudit, showToast]
  );

  const updateSalesFollowUpDate = useCallback(
    async (saleId: string, nextFollowUpDate: string) => {
      const sale = salesRecords.find((s) => s.id === saleId);
      if (!sale || !SCHEMA_LIMITS.DATE_KEY_PATTERN.test(nextFollowUpDate)) return;

      const meta = extractSolarLeadMeta(sale);
      const updatedNotes = encodeSolarMetaIntoNotes(meta.cleanNotes, {
        connectionType: meta.connectionType,
        roofType: meta.roofType,
        nextFollowUpDate,
      });

      setBusyAction(true);
      try {
        if (uid && isOnline) {
          await updateDoc(doc(db, 'salesRecords', saleId), {
            notes: updatedNotes,
            updatedAt: serverTimestamp(),
          });
        } else {
          setSalesRecords((prev) =>
            prev.map((s) =>
              s.id === saleId
                ? { ...s, notes: updatedNotes, nextFollowUpDate }
                : s
            )
          );
        }

        await appendAudit(
          sale.officerName,
          'Field Officer',
          'Sales',
          `Rescheduled follow-up for ${sale.customerName} (${sale.capacityKw} kW) to ${nextFollowUpDate}`,
          saleId
        );
        showToast(
          lang === 'hi'
            ? `${sale.customerName} का अगला फॉलो-अप ${nextFollowUpDate} पर सेट किया गया।`
            : `Follow-up for ${sale.customerName} scheduled for ${nextFollowUpDate}.`
        );
      } catch (error) {
        if (uid && isOnline) {
          handleFirestoreError(error, OperationType.UPDATE, `salesRecords/${saleId}`);
        }
      } finally {
        setBusyAction(false);
      }
    },
    [salesRecords, uid, isOnline, lang, appendAudit, showToast]
  );

  const toggleVerifySale = useCallback(
    async (saleId: string, verified: boolean) => {
      const sale = salesRecords.find((s) => s.id === saleId);
      if (!sale) return;

      setBusyAction(true);
      try {
        if (uid) {
          await updateDoc(doc(db, 'salesRecords', saleId), {
            employerVerified: verified,
            updatedAt: serverTimestamp(),
          });
        } else {
          setSalesRecords((prev) =>
            prev.map((s) => (s.id === saleId ? { ...s, employerVerified: verified } : s))
          );
        }

        await appendAudit(
          'Employer Admin',
          'Employer',
          'Sales',
          `${verified ? 'Verified' : 'Unverified'} ${sale.officerName}'s deal with ${sale.customerName}`,
          saleId
        );
        showToast(verified ? 'Deal verified by Employer.' : 'Deal verification removed.');
      } catch (error) {
        if (uid) handleFirestoreError(error, OperationType.UPDATE, `salesRecords/${saleId}`);
      } finally {
        setBusyAction(false);
      }
    },
    [salesRecords, uid, appendAudit, showToast]
  );

  // --- TEAM & DEMO RESET ACTIONS ---
  const addFieldOfficer = useCallback(
    async (params: {
      name: string;
      employeeCode: string;
      roleTitle: string;
      territory: string;
      phone: string;
      monthlyKwTarget: number;
      monthlyRevenueTarget: number;
    }) => {
      const id = sanitizeId(`off_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`);
      const name = clampStr(params.name, SCHEMA_LIMITS.NAME_MAX, 'New Field Officer');
      const rawCode = params.employeeCode.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
      const employeeCode = rawCode.length >= 2 ? rawCode : `BSA-FO-${officers.length + 101}`;
      const roleTitle = clampStr(params.roleTitle, SCHEMA_LIMITS.ROLE_MAX, 'Field Solar Officer');
      const territory = clampStr(params.territory, SCHEMA_LIMITS.TERRITORY_MAX, 'Raebareli Zone');
      const phone = clampStr(params.phone, SCHEMA_LIMITS.PHONE_MAX, '+91 98000 00000');
      const monthlyKwTarget = Math.round(clampNum(params.monthlyKwTarget, 1, 10000, 50));
      const monthlyRevenueTarget = Math.round(
        clampNum(params.monthlyRevenueTarget, 1000, 100000000, 1800000)
      );

      setBusyAction(true);
      try {
        if (uid) {
          await setDoc(doc(db, 'officers', id), {
            ownerId: uid,
            name,
            employeeCode,
            roleTitle,
            territory,
            phone,
            monthlyKwTarget,
            monthlyRevenueTarget,
            activeStatus: 'Offline',
            lastLat: 26.1568,
            lastLng: 80.9682,
            lastLocationName: 'Baiswara Solar Agency HQ, Lalganj',
            trackingActive: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const officer: FieldOfficer = {
            id,
            ownerId: LOCAL_OWNER_ID,
            name,
            employeeCode,
            roleTitle,
            territory,
            phone,
            monthlyKwTarget,
            monthlyRevenueTarget,
            activeStatus: 'Offline',
            lastLat: 26.1568,
            lastLng: 80.9682,
            lastLocationName: 'Baiswara Solar Agency HQ, Lalganj',
            trackingActive: false,
          };
          setOfficers((prev) => [...prev, officer]);
        }

        await appendAudit(
          'Employer Admin',
          'Employer',
          'Team',
          `Added field officer ${name} (${employeeCode}) for ${territory}`,
          id
        );
        showToast(`Added ${name} (${employeeCode}) to Baiswara Solar Agency team.`);
      } catch (error) {
        if (uid) handleFirestoreError(error, OperationType.CREATE, `officers/${id}`);
      } finally {
        setBusyAction(false);
      }
    },
    [officers.length, uid, appendAudit, showToast]
  );

  const updateOfficerTargets = useCallback(
    async (officerId: string, monthlyKwTarget: number, monthlyRevenueTarget: number) => {
      const officer = officers.find((o) => o.id === officerId);
      if (!officer) return;
      const safeKw = Math.round(clampNum(monthlyKwTarget, 1, 10000, officer.monthlyKwTarget));
      const safeRev = Math.round(
        clampNum(monthlyRevenueTarget, 1000, 100000000, officer.monthlyRevenueTarget)
      );

      setBusyAction(true);
      try {
        if (uid) {
          await updateDoc(doc(db, 'officers', officerId), {
            monthlyKwTarget: safeKw,
            monthlyRevenueTarget: safeRev,
            updatedAt: serverTimestamp(),
          });
        } else {
          setOfficers((prev) =>
            prev.map((o) =>
              o.id === officerId
                ? { ...o, monthlyKwTarget: safeKw, monthlyRevenueTarget: safeRev }
                : o
            )
          );
        }

        await appendAudit(
          'Employer Admin',
          'Employer',
          'Sales',
          `Adjusted ${officer.name}'s monthly target to ${safeKw} kW / ₹${safeRev.toLocaleString('en-IN')}`,
          officerId
        );
        showToast(`Updated ${officer.name}'s monthly targets.`);
      } catch (error) {
        if (uid) handleFirestoreError(error, OperationType.UPDATE, `officers/${officerId}`);
      } finally {
        setBusyAction(false);
      }
    },
    [officers, uid, appendAudit, showToast]
  );

  const resetDemoData = useCallback(async () => {
    setBusyAction(true);
    try {
      if (uid) {
        const collectionsToClear = [
          'attendanceLogs',
          'taClaims',
          'salesRecords',
          'auditLogs',
          'officers',
        ] as const;

        for (const colName of collectionsToClear) {
          const snap = await getDocs(
            query(collection(db, colName), where('ownerId', '==', uid), limit(500))
          );
          if (!snap.empty) {
            const delBatch = writeBatch(db);
            snap.docs.forEach((d) => delBatch.delete(d.ref));
            await delBatch.commit();
          }
        }
        await initializeFirestoreConfig(uid);
      } else {
        const empty = makeEmptyStore(LOCAL_OWNER_ID);
        persistLocalState(empty);
        try {
          localStorage.setItem(LOCAL_DATA_KEY, JSON.stringify(empty));
        } catch {
          // ignore
        }
      }
      setSelectedOfficerId('');
      recentVisitFingerprintsRef.current.clear();
      try {
        localStorage.removeItem('bsa_gps_stops_v1');
        localStorage.removeItem('bsa_gps_stops_v2');
        localStorage.removeItem('bsa_local_preview_v1');
        localStorage.removeItem('bsa_photo_proofs_v1');
        localStorage.removeItem(PHOTO_PROOFS_STORAGE_KEY);
        localStorage.removeItem(OFFLINE_QUEUE_KEY);
        localStorage.removeItem(SELECTED_OFFICER_KEY);
      } catch {
        // ignore
      }
      setOfflineQueue([]);
      setPhotoProofs([]);
      showToast(
        lang === 'hi'
          ? 'सभी डेटा स्थायी रूप से साफ़ हो गया। वर्कस्पेस स्वच्छ 0-स्थिति पर तैयार है।'
          : 'All records cleared. Workspace reset to a clean 0-state.'
      );
    } catch (error) {
      if (uid) handleFirestoreError(error, OperationType.DELETE, 'workspace-reset');
    } finally {
      setBusyAction(false);
    }
  }, [uid, initializeFirestoreConfig, persistLocalState, setSelectedOfficerId, lang, showToast]);

  const value = useMemo<AgencyContextValue>(
    () => ({
      user,
      authReady,
      isLocalPreview,
      loadingData,
      busyAction,
      dataError,
      signInGoogle,
      enterLocalPreview,
      signOutWorkspace,
      role,
      setRole,
      lang,
      t,
      setLang,
      toggleLang,
      selectedOfficerId,
      setSelectedOfficerId,
      customLogoUrl,
      setCustomLogoUrl,
      config,
      officers,
      attendanceLogs,
      taClaims,
      salesRecords,
      auditLogs,
      photoProofs,
      isOnline,
      isBrowserOnline,
      simulatedOffline,
      toggleSimulatedOffline,
      offlineQueue,
      pendingSyncRecordIds,
      isSyncingOffline,
      lastSyncedAtIso,
      syncOfflineQueue,
      toast,
      showToast,
      dismissToast,
      checkInOfficer,
      toggleBreakOfficer,
      checkOutOfficer,
      reviewAttendance,
      updateOfficerTracking,
      submitTaClaim,
      reviewTaClaim,
      updateAgencyRates,
      addSalesRecord,
      updateSalesStage,
      updateSalesFollowUpDate,
      toggleVerifySale,
      addFieldOfficer,
      updateOfficerTargets,
      resetDemoData,
    }),
    [
      user,
      authReady,
      isLocalPreview,
      loadingData,
      busyAction,
      dataError,
      signInGoogle,
      enterLocalPreview,
      signOutWorkspace,
      role,
      setRole,
      lang,
      t,
      setLang,
      toggleLang,
      selectedOfficerId,
      setSelectedOfficerId,
      customLogoUrl,
      setCustomLogoUrl,
      config,
      officers,
      attendanceLogs,
      taClaims,
      salesRecords,
      auditLogs,
      photoProofs,
      isOnline,
      isBrowserOnline,
      simulatedOffline,
      toggleSimulatedOffline,
      offlineQueue,
      pendingSyncRecordIds,
      isSyncingOffline,
      lastSyncedAtIso,
      syncOfflineQueue,
      toast,
      showToast,
      dismissToast,
      checkInOfficer,
      toggleBreakOfficer,
      checkOutOfficer,
      reviewAttendance,
      updateOfficerTracking,
      submitTaClaim,
      reviewTaClaim,
      updateAgencyRates,
      addSalesRecord,
      updateSalesStage,
      updateSalesFollowUpDate,
      toggleVerifySale,
      addFieldOfficer,
      updateOfficerTargets,
      resetDemoData,
    ]
  );

  return <AgencyContext.Provider value={value}>{children}</AgencyContext.Provider>;
};

export function useAgency(): AgencyContextValue {
  const ctx = useContext(AgencyContext);
  if (!ctx) throw new Error('useAgency must be used within AgencyProvider');
  return ctx;
}
