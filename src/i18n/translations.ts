export type AppLang = 'en' | 'hi';

export interface Translations {
  // Brand & Shell
  appName: string;
  companyTagline: string;
  uploadLogo: string;
  changeLogo: string;
  removeLogoTitle: string;
  fieldOfficer: string;
  employer: string;
  employerDashboard: string;
  fieldOfficerInterfaces: string;
  employerLiveCommand: string;
  navAttendance: string;
  navAttendanceShort: string;
  navGpsTa: string;
  navGpsTaShort: string;
  navSales: string;
  navSalesShort: string;
  navEmployerShort: string;
  activeOfficer: string;
  employerCommandBanner: (count: number) => string;
  cloudSynced: string;
  localPreview: string;
  connectCloudSync: string;
  resetDemo: string;
  signOut: string;
  exit: string;
  initializing: string;
  resetModalTitle: string;
  resetModalBody: string;
  cancel: string;
  resetting: string;
  resetDemoData: string;

  // Login Splash
  splashKicker: string;
  splashSubtitle: string;
  signInGoogle: string;
  connectingCloud: string;
  openLocalPreview: string;
  splashFootnote: string;
  threeInterfacesTitle: string;
  threeInterfacesDesc: string;
  feature1Title: string;
  feature1Desc: string;
  feature2Title: string;
  feature2Desc: string;
  feature3Title: string;
  feature3Desc: string;
  splashFooterBadge: string;

  // Attendance Interface
  attTitle: string;
  attSyncHint: string;
  currentShiftStatus: string;
  notCheckedIn: string;
  inAt: string;
  liveShiftTimer: string;
  shiftActivityType: string;
  startLocationLabel: string;
  startLocationPlaceholder: (fallback: string) => string;
  verificationNoteLabel: string;
  verificationNotePlaceholder: string;
  attachSelfie: string;
  photoAttached: string;
  attachedReference: string;
  recordingCheckIn: string;
  checkInStart: (shiftTypeLabel: string) => string;
  checkoutNoteLabel: string;
  checkoutNotePlaceholder: string;
  resumeFieldShift: string;
  takeShortBreak: string;
  savingCheckOut: string;
  checkOutEndShift: string;
  attSummaryTitle: string;
  loggedShifts: string;
  employerApprovedCount: (count: number) => string;
  cumulativeHours: string;
  recordedAcrossShifts: string;
  assignedTerritory: string;
  lastKnownSite: string;
  contactNumber: string;
  dailyAttendanceHistory: string;
  entriesCount: (count: number) => string;
  noAttendanceYet: (name: string) => string;
  employerNotePrefix: string;
  pendingReview: string;
  activeShiftTag: string;
  noOfficerSelectedAtt: string;

  // GPS & TA Interface
  gpsTitle: string;
  currentGps: string;
  liveGpsActive: string;
  enableGpsTracking: string;
  mapHeaderTitle: string;
  mapHeaderHint: string;
  logVisitedStopTitle: string;
  resetStops: string;
  logStop: string;
  gpsPing: string;
  locating: string;
  activeWaypoints: (count: number) => string;
  autoDistance: string;
  taCalculatorTitle: string;
  routeDescription: string;
  routeDescPlaceholder: string;
  distanceKmLabel: string;
  autoPlaceholder: (km: string) => string;
  ratePerKmLabel: string;
  dailyMealDaLabel: string;
  tollParkingLabel: string;
  fuelKmRow: (km: string, rate: string) => string;
  dailyAllowanceRow: string;
  tollMiscRow: string;
  totalClaimableTa: string;
  submittingClaim: string;
  submitTaClaimBtn: string;
  submittedTaClaimsTitle: string;
  claimsCount: (count: number) => string;
  noTaClaimsYet: (name: string) => string;
  stopsWord: string;
  employerRemarkPrefix: string;
  noOfficerSelectedGps: string;

  // Sales Interface
  salesTitle: string;
  targetLabel: string;
  closeDealForm: string;
  logSolarDealBtn: string;
  newSolarEntryTitle: (name: string) => string;
  syncsLeaderboardHint: string;
  customerNameLabel: string;
  customerNamePlaceholder: string;
  customerSegmentLabel: string;
  locationTownLabel: string;
  solarProductLabel: string;
  capacityKwLabel: string;
  dealValueLabel: string;
  pipelineStageLabel: string;
  panelSpecNoteLabel: string;
  panelSpecPlaceholder: string;
  saving: string;
  saveSalesRecord: string;
  bookedCapacity: string;
  ofKwTarget: (pct: number, target: number) => string;
  bookedRevenue: string;
  ofRevTarget: (pct: number, targetStr: string) => string;
  conversionRateLabel: string;
  bookedOutOfLogged: (booked: number, total: number) => string;
  openPipelineValue: string;
  activeQuotesSurveys: (count: number) => string;
  comparisonChartTitle: string;
  bookedKwLegend: string;
  targetKwLegend: string;
  officersDealsTab: (firstName: string) => string;
  allAgencyDealsTab: (count: number) => string;
  searchSalesPlaceholder: string;
  allProducts: string;
  allStages: string;
  allDates: string;
  last7Days: string;
  last30Days: string;
  noSalesMatch: string;
  verifiedLabel: string;
  noOfficerSelectedSales: string;

  // Employer Dashboard
  empTitle: string;
  empSubtitle: string;
  allFieldOfficers: (count: number) => string;
  inspectPrefix: string;
  addFieldOfficerBtn: string;
  onboardOfficerTitle: string;
  fullNameLabel: string;
  empCodeLabel: string;
  roleTitleLabel: string;
  territoryLabel: string;
  phoneLabel: string;
  monthlyKwTargetLabel: string;
  monthlyRevTargetLabel: string;
  addOfficerSubmit: string;
  officersOnDuty: string;
  gpsTrackingLiveCount: (count: number) => string;
  pendingApprovals: string;
  attAndTaCounts: (att: number, ta: number) => string;
  totalFieldTravelTa: string;
  totalTaPrefix: string;
  agencyBookedSales: string;
  bookedSuffix: string;
  tabOverview: string;
  tabAttendance: (pending: number) => string;
  tabGpsTa: (pending: number) => string;
  tabSalesLeaderboard: string;
  tabAuditTrail: (count: number) => string;
  liveStatusBoardTitle: string;
  clickOfficerFilter: string;
  gpsLive: string;
  gpsIdle: string;
  realtimeActivityStream: string;
  viewAll: string;
  attReviewQueueTitle: string;
  recordsCount: (count: number) => string;
  durationPrefix: string;
  verificationPrefix: string;
  employerRemarkPlaceholder: string;
  approveBtn: string;
  flagBtn: string;
  taRatePolicyTitle: string;
  taRatePolicyDesc: string;
  perKmRateLabel: string;
  dailyDaLabel: string;
  updatePolicyBtn: string;
  taClaimsQueueTitle: string;
  routePrefix: string;
  noteNeftPlaceholder: string;
  reimburseBtn: string;
  queryBtn: string;
  targetAttainmentChartTitle: string;
  leaderboardTitle: string;
  colRankOfficer: string;
  colBookedKw: string;
  colTargetKw: string;
  colBookedRev: string;
  colConversion: string;
  colFieldKm: string;
  colTargets: string;
  saveBtn: string;
  adjustTargetBtn: string;
  allDealsVerifyTitle: string;
  dealsCount: (count: number) => string;
  officerPrefix: string;
  verifyDealBtn: string;
  auditLogTitle: string;
  eventsCount: (count: number) => string;
  independentLangHint: string;
}

const EN: Translations = {
  appName: 'Baiswara S.A. FF',
  companyTagline: 'Solar Field Force Automation',
  uploadLogo: 'Upload Logo',
  changeLogo: 'Change Logo',
  removeLogoTitle: 'Remove uploaded logo',
  fieldOfficer: 'Field Employee',
  employer: 'Admin / Manager',
  employerDashboard: 'Admin Dashboard',
  fieldOfficerInterfaces: 'Field Sales Employee',
  employerLiveCommand: 'Admin / Manager View',
  navAttendance: 'Home / Attendance',
  navAttendanceShort: 'Attendance',
  navGpsTa: 'TA Claims & GPS',
  navGpsTaShort: 'TA Claims',
  navSales: 'Visits / Sales',
  navSalesShort: 'Visits/Sales',
  navEmployerShort: 'Profile',
  activeOfficer: 'Active Employee:',
  employerCommandBanner: (count) =>
    `Admin / Manager View · Live Tracking ${count} Field Sales Employees`,
  cloudSynced: 'Cloud Synced',
  localPreview: 'Local Device Mode',
  connectCloudSync: 'Connect Google Cloud Sync',
  resetDemo: 'Reset Data',
  signOut: 'Sign Out',
  exit: 'Exit',
  initializing: 'Initializing Baiswara S.A. FF...',
  resetModalTitle: 'Reset All Workspace Data?',
  resetModalBody:
    'This permanently clears all stored field officers, attendance logs, GPS routes, TA claims, photo proofs, and solar sales leads back to a clean 0-state.',
  cancel: 'Cancel',
  resetting: 'Clearing...',
  resetDemoData: 'Clear All Data',

  splashKicker: 'Production Field Force Automation & Live Command',
  splashSubtitle:
    'Unified field operations for solar panel trading across Raebareli, Lalganj, Unnao, and Lucknow South. Track daily attendance with live camera proof, GPS routes with anti-fraud TA calculation, and solar sales leads synced directly to the Admin Dashboard.',
  signInGoogle: 'Sign in with Google for Live Cloud Sync',
  connectingCloud: 'Connecting to Cloud Sync...',
  openLocalPreview: 'Continue Locally on This Device',
  splashFootnote:
    'Starts clean at 0-state with zero sample data. Sign in with Google for live multi-device cloud sync, then click "Add Field Officer" to onboard your real team.',
  threeInterfacesTitle: 'Three Connected Field Interfaces',
  threeInterfacesDesc:
    'Every field update streams directly into the Admin Command Dashboard with timestamps and audit records.',
  feature1Title: '1. Attendance & Live Photo Proof',
  feature1Desc:
    'One-tap punch-in, break, and punch-out with mandatory live camera capture, shift timer, and admin approval queue.',
  feature2Title: '2. GPS Route & Anti-Fraud TA',
  feature2Desc:
    'Interactive Baiswara regional route map, site stop logging, ₹3.50/km automatic TA math, and strict <2 km anti-fraud protection.',
  feature3Title: '3. Solar Sales Pipeline & Follow-ups',
  feature3Desc:
    'Log system kW, On-Grid/Off-Grid/Hybrid specs, roof type, follow-up reminders, and export filtered CSV / Excel reports.',
  splashFooterBadge: 'Baiswara Solar Agency · Field Force Assessment Workflow',

  attTitle: 'Attendance & Shift Log',
  attSyncHint: 'Syncs live to Employer Command Dashboard',
  currentShiftStatus: 'Current Shift Status',
  notCheckedIn: 'Not Checked In',
  inAt: 'In at',
  liveShiftTimer: 'Live Shift Timer',
  shiftActivityType: 'Shift Activity Type',
  startLocationLabel: 'Start Location / Site Note',
  startLocationPlaceholder: (fallback) => `e.g. ${fallback}`,
  verificationNoteLabel: 'Verification Note / Optional Field Selfie',
  verificationNotePlaceholder: 'Dealer counter note, odometer reading, or verification detail',
  attachSelfie: 'Attach Selfie',
  photoAttached: 'Photo Attached',
  attachedReference: 'Attached reference:',
  recordingCheckIn: 'Recording Check-In...',
  checkInStart: (shiftTypeLabel) => `Check In — Start ${shiftTypeLabel}`,
  checkoutNoteLabel: 'Optional Check-Out Summary / Closing Proof Note',
  checkoutNotePlaceholder: 'Add closing visit summary before checking out...',
  resumeFieldShift: 'Resume Field Shift',
  takeShortBreak: 'Take Short Break',
  savingCheckOut: 'Saving Check-Out...',
  checkOutEndShift: 'Check Out & End Shift',
  attSummaryTitle: 'Attendance Summary',
  loggedShifts: 'Logged Shifts',
  employerApprovedCount: (count) => `${count} Employer Approved`,
  cumulativeHours: 'Cumulative Hours',
  recordedAcrossShifts: 'Recorded across shifts',
  assignedTerritory: 'Assigned Territory',
  lastKnownSite: 'Last Known Site',
  contactNumber: 'Contact Number',
  dailyAttendanceHistory: 'Daily Attendance History',
  entriesCount: (count) => `${count} entries`,
  noAttendanceYet: (name) =>
    `No attendance logs recorded for ${name} yet. Tap Check In above to begin today's shift.`,
  employerNotePrefix: 'Employer note:',
  pendingReview: 'Pending Review',
  activeShiftTag: 'Active',
  noOfficerSelectedAtt:
    "No field officers added yet — switch to Admin / Manager View and click 'Add Field Officer' to begin.",

  gpsTitle: 'GPS Route & TA Claim System',
  currentGps: 'Current GPS',
  liveGpsActive: 'Live GPS Tracking Active',
  enableGpsTracking: 'Enable GPS Tracking',
  mapHeaderTitle: 'Baiswara Solar Belt Corridor · Raebareli / Unnao / Lucknow South',
  mapHeaderHint: 'Tap any site pin to inspect coordinates',
  logVisitedStopTitle: 'Log Visited Solar Site / Dealer Stop',
  resetStops: 'Reset Stops',
  logStop: 'Log Stop',
  gpsPing: 'GPS Ping',
  locating: 'Locating...',
  activeWaypoints: (count) => `Active Route Waypoints (${count})`,
  autoDistance: 'Auto Distance:',
  taCalculatorTitle: 'Travel Allowance (TA) Calculator',
  routeDescription: 'Route Description',
  routeDescPlaceholder: 'e.g. Lalganj HQ → Raebareli Dealer Visit',
  distanceKmLabel: 'Distance (km)',
  autoPlaceholder: (km) => `${km} (auto)`,
  ratePerKmLabel: 'Rate (₹ / km)',
  dailyMealDaLabel: 'Daily / Meal DA (₹)',
  tollParkingLabel: 'Toll / Parking (₹)',
  fuelKmRow: (km, rate) => `Fuel / KM (${km} km × ₹${rate})`,
  dailyAllowanceRow: 'Daily / Meal Allowance',
  tollMiscRow: 'Toll / Misc Receipts',
  totalClaimableTa: 'Total Claimable TA',
  submittingClaim: 'Submitting Claim...',
  submitTaClaimBtn: 'Submit TA Claim to Employer',
  submittedTaClaimsTitle: 'Submitted Route & TA Claims',
  claimsCount: (count) => `${count} claims`,
  noTaClaimsYet: (name) =>
    `No TA claims filed by ${name} yet. Log stops above and submit your route claim.`,
  stopsWord: 'stops',
  employerRemarkPrefix: 'Employer remark:',
  noOfficerSelectedGps:
    "No field officers added yet — switch to Admin / Manager View and click 'Add Field Officer' to begin.",

  salesTitle: 'Sales Performance & Pipeline',
  targetLabel: 'Target',
  closeDealForm: 'Close Deal Form',
  logSolarDealBtn: 'Log Solar Inquiry / Order',
  newSolarEntryTitle: (name) => `New Solar Panel Trading Entry (${name})`,
  syncsLeaderboardHint: 'Syncs immediately to Employer Leaderboard',
  customerNameLabel: 'Customer / Dealer Name *',
  customerNamePlaceholder: 'e.g. Awadh Solar Depot',
  customerSegmentLabel: 'Customer Segment',
  locationTownLabel: 'Location / Town',
  solarProductLabel: 'Solar Product Category',
  capacityKwLabel: 'Capacity (kW)',
  dealValueLabel: 'Deal Value (₹ INR)',
  pipelineStageLabel: 'Pipeline Stage',
  panelSpecNoteLabel: 'Panel Spec / Deal Note',
  panelSpecPlaceholder: 'e.g. 580Wp DCR pallet + 25% advance',
  saving: 'Saving...',
  saveSalesRecord: 'Save Sales Record',
  bookedCapacity: 'Booked Capacity',
  ofKwTarget: (pct, target) => `${pct}% of ${target} kW target`,
  bookedRevenue: 'Booked Revenue',
  ofRevTarget: (pct, targetStr) => `${pct}% of ${targetStr}`,
  conversionRateLabel: 'Lead-to-Order Conversion',
  bookedOutOfLogged: (booked, total) => `${booked} booked out of ${total} logged leads`,
  openPipelineValue: 'Open Pipeline Value',
  activeQuotesSurveys: (count) => `${count} active quotes & surveys`,
  comparisonChartTitle: 'Individual Officers: Booked kW vs Monthly Target',
  bookedKwLegend: 'Booked kW',
  targetKwLegend: 'Target kW',
  officersDealsTab: (firstName) => `${firstName}'s Deals`,
  allAgencyDealsTab: (count) => `All Agency Deals (${count})`,
  searchSalesPlaceholder: 'Search customer, town, product...',
  allProducts: 'All Products',
  allStages: 'All Stages',
  allDates: 'All Dates',
  last7Days: 'Last 7 Days',
  last30Days: 'Last 30 Days',
  noSalesMatch:
    'No sales records match the current filters. Clear filters or log a new solar inquiry above.',
  verifiedLabel: 'Verified',
  noOfficerSelectedSales:
    "No field officers added yet — switch to Admin / Manager View and click 'Add Field Officer' to begin.",

  empTitle: 'Employer Live Command Dashboard',
  empSubtitle: 'Baiswara Solar Agency · Real-time Field Force Assessment & Approvals',
  allFieldOfficers: (count) => `All Field Officers (${count})`,
  inspectPrefix: 'Inspect:',
  addFieldOfficerBtn: 'Add Field Officer',
  onboardOfficerTitle: 'Onboard New Solar Field Officer',
  fullNameLabel: 'Full Name *',
  empCodeLabel: 'Employee Code',
  roleTitleLabel: 'Role Title',
  territoryLabel: 'Territory',
  phoneLabel: 'Phone',
  monthlyKwTargetLabel: 'Monthly kW Target',
  monthlyRevTargetLabel: 'Monthly Revenue Target (₹)',
  addOfficerSubmit: 'Add Officer',
  officersOnDuty: 'Officers On Field Duty',
  gpsTrackingLiveCount: (count) => `${count} GPS tracking live`,
  pendingApprovals: 'Pending Approvals',
  attAndTaCounts: (att, ta) => `${att} Attendance · ${ta} TA Claims`,
  totalFieldTravelTa: 'Total Field Travel & TA',
  totalTaPrefix: 'Total TA:',
  agencyBookedSales: 'Agency Booked Solar Sales',
  bookedSuffix: 'booked',
  tabOverview: 'Live Overview',
  tabAttendance: (pending) => `Attendance (${pending})`,
  tabGpsTa: (pending) => `GPS & TA (${pending})`,
  tabSalesLeaderboard: 'Sales Leaderboard',
  tabAuditTrail: (count) => `Audit Trail (${count})`,
  liveStatusBoardTitle: 'Field Officer Live Status Board',
  clickOfficerFilter: 'Click officer to filter',
  gpsLive: 'GPS Live',
  gpsIdle: 'GPS Idle',
  realtimeActivityStream: 'Real-Time Field Activity Stream',
  viewAll: 'View All',
  attReviewQueueTitle: 'Field Officer Attendance Review Queue',
  recordsCount: (count) => `${count} records`,
  durationPrefix: 'Duration:',
  verificationPrefix: 'Verification:',
  employerRemarkPlaceholder: 'Employer remark...',
  approveBtn: 'Approve',
  flagBtn: 'Flag',
  taRatePolicyTitle: 'Agency Standard TA Rate Configuration',
  taRatePolicyDesc: 'Applied automatically as default in Field Officer TA Calculators',
  perKmRateLabel: 'Per-KM Rate (₹)',
  dailyDaLabel: 'Daily DA (₹)',
  updatePolicyBtn: 'Update Policy',
  taClaimsQueueTitle: 'Travel Allowance (TA) Claims Queue',
  routePrefix: 'Route:',
  noteNeftPlaceholder: 'Note / NEFT ref...',
  reimburseBtn: 'Reimburse',
  queryBtn: 'Query',
  targetAttainmentChartTitle: 'Individual Field Officer Solar Target Attainment (kW)',
  leaderboardTitle: 'Individual Employee Performance Leaderboard',
  colRankOfficer: 'Rank & Officer',
  colBookedKw: 'Booked kW',
  colTargetKw: 'Target kW',
  colBookedRev: 'Booked Revenue',
  colConversion: 'Conversion',
  colFieldKm: 'Field KM',
  colTargets: 'Targets',
  saveBtn: 'Save',
  adjustTargetBtn: 'Adjust Target',
  allDealsVerifyTitle: 'All Deals & Employer Verification',
  dealsCount: (count) => `${count} deals`,
  officerPrefix: 'Officer:',
  verifyDealBtn: 'Verify Deal',
  auditLogTitle: 'Complete Timestamped Operational Audit Log',
  eventsCount: (count) => `${count} events`,
  independentLangHint: 'Independent language setting',
};

const HI: Translations = {
  appName: 'Baiswara S.A. FF',
  companyTagline: 'सोलर फील्ड फोर्स ऑटोमेशन',
  uploadLogo: 'लोगो अपलोड करें',
  changeLogo: 'लोगो बदलें',
  removeLogoTitle: 'अपलोड किया गया लोगो हटाएं',
  fieldOfficer: 'फील्ड कर्मचारी',
  employer: 'एडमिन / मैनेजर',
  employerDashboard: 'एडमिन डैशबोर्ड',
  fieldOfficerInterfaces: 'फील्ड सेल्स कर्मचारी',
  employerLiveCommand: 'एडमिन / मैनेजर व्यू',
  navAttendance: 'होम / उपस्थिति',
  navAttendanceShort: 'उपस्थिति',
  navGpsTa: 'जीपीएस और TA दावे',
  navGpsTaShort: 'TA दावे',
  navSales: 'विज़िट / बिक्री',
  navSalesShort: 'विज़िट/बिक्री',
  navEmployerShort: 'प्रोफ़ाइल',
  activeOfficer: 'चयनित कर्मचारी:',
  employerCommandBanner: (count) =>
    `एडमिन / मैनेजर व्यू · ${count} फील्ड सेल्स कर्मचारियों की लाइव ट्रैकिंग`,
  cloudSynced: 'क्लाउड सिंक सक्रिय',
  localPreview: 'लोकल डिवाइस मोड',
  connectCloudSync: 'गूगल क्लाउड सिंक जोड़ें',
  resetDemo: 'डेटा रीसेट',
  signOut: 'साइन आउट',
  exit: 'बाहर निकलें',
  initializing: 'Baiswara S.A. FF लोड हो रहा है...',
  resetModalTitle: 'क्या सभी वर्कस्पेस डेटा साफ़ करें?',
  resetModalBody:
    'इससे सभी सहेजे गए फील्ड ऑफिसर्स, उपस्थिति लॉग, जीपीएस रूट, यात्रा भत्ता (TA) दावे, फोटो प्रूफ और सोलर बिक्री लीड्स स्थायी रूप से हटकर स्वच्छ 0-स्थिति पर आ जाएंगे।',
  cancel: 'रद्द करें',
  resetting: 'साफ़ हो रहा है...',
  resetDemoData: 'सभी डेटा साफ़ करें',

  splashKicker: 'प्रोडक्शन फील्ड फोर्स ऑटोमेशन एवं लाइव कमांड',
  splashSubtitle:
    'रायबरेली, लालगंज, उन्नाव और लखनऊ साउथ में सोलर पैनल ट्रेडिंग के लिए एकीकृत फील्ड ऑपरेशन ऐप। लाइव कैमरा प्रूफ उपस्थिति, एंटी-फ्रॉड जीपीएस यात्रा भत्ता (TA), और सोलर बिक्री लीड्स सीधे एडमिन डैशबोर्ड से सिंक होते हैं।',
  signInGoogle: 'लाइव क्लाउड सिंक के लिए Google से साइन इन करें',
  connectingCloud: 'क्लाउड सिंक से जुड़ रहा है...',
  openLocalPreview: 'इस डिवाइस पर लोकल मोड में खोलें',
  splashFootnote:
    'स्वच्छ 0-स्थिति से शुरू होता है (कोई नमूना डेटा नहीं)। लाइव क्लाउड सिंक के लिए Google से साइन इन करें और "नया ऑफिसर जोड़ें" पर क्लिक करके अपनी वास्तविक टीम जोड़ें।',
  threeInterfacesTitle: 'तीन लाइव जुड़े हुए फील्ड मॉड्यूल',
  threeInterfacesDesc:
    'फील्ड कर्मचारी का हर अपडेट समय-मुहर और ऑडिट लॉग के साथ तुरंत एडमिन कमांड डैशबोर्ड में दिखता है।',
  feature1Title: '1. उपस्थिति एवं लाइव फोटो प्रूफ',
  feature1Desc:
    'अनिवार्य लाइव कैमरा कैप्चर, शिफ्ट टाइमर, शिफ्ट प्रकार और एडमिन अनुमोदन के साथ वन-टैप पंच-इन व पंच-आउट।',
  feature2Title: '2. जीपीएस रूट और एंटी-फ्रॉड यात्रा भत्ता',
  feature2Desc:
    'बैसवारा क्षेत्रीय रूट मैप, साइट स्टॉप लॉगिंग, ₹3.50/किमी स्वचालित TA गणना और <2 km एंटी-फ्रॉड सुरक्षा।',
  feature3Title: '3. सोलर बिक्री पाइपलाइन और फॉलो-अप',
  feature3Desc:
    'kW क्षमता, ऑन-ग्रिड/ऑफ-ग्रिड/हाइब्रिड, छत प्रकार, फॉलो-अप रिमाइंडर और फ़िल्टर की गई CSV / Excel रिपोर्ट डाउनलोड करें।',
  splashFooterBadge: 'Baiswara Solar Agency · फील्ड फोर्स असेसमेंट प्रणाली',

  attTitle: 'उपस्थिति एवं शिफ्ट लॉग',
  attSyncHint: 'नियोक्ता कमांड डैशबोर्ड से लाइव सिंक',
  currentShiftStatus: 'वर्तमान शिफ्ट स्थिति',
  notCheckedIn: 'चेक-इन नहीं हुआ',
  inAt: 'चेक-इन समय',
  liveShiftTimer: 'लाइव शिफ्ट टाइमर',
  shiftActivityType: 'शिफ्ट गतिविधि प्रकार',
  startLocationLabel: 'प्रारंभ स्थान / साइट नोट',
  startLocationPlaceholder: (fallback) => `उदा. ${fallback}`,
  verificationNoteLabel: 'सत्यापन नोट / वैकल्पिक फील्ड सेल्फी',
  verificationNotePlaceholder: 'डीलर काउंटर नोट, ओडोमीटर रीडिंग या सत्यापन विवरण',
  attachSelfie: 'सेल्फी जोड़ें',
  photoAttached: 'फोटो संलग्न',
  attachedReference: 'संलग्न संदर्भ:',
  recordingCheckIn: 'चेक-इन दर्ज हो रहा है...',
  checkInStart: (shiftTypeLabel) => `चेक-इन करें — ${shiftTypeLabel} शुरू करें`,
  checkoutNoteLabel: 'वैकल्पिक चेक-आउट सारांश / समापन नोट',
  checkoutNotePlaceholder: 'चेक-आउट से पहले विज़िट सारांश लिखें...',
  resumeFieldShift: 'फील्ड शिफ्ट फिर शुरू करें',
  takeShortBreak: 'ब्रेक लें',
  savingCheckOut: 'चेक-आउट सहेजा जा रहा है...',
  checkOutEndShift: 'चेक-आउट करें और शिफ्ट समाप्त करें',
  attSummaryTitle: 'उपस्थिति सारांश',
  loggedShifts: 'दर्ज शिफ्ट',
  employerApprovedCount: (count) => `${count} नियोक्ता द्वारा स्वीकृत`,
  cumulativeHours: 'कुल कार्य घंटे',
  recordedAcrossShifts: 'सभी शिफ्ट में दर्ज',
  assignedTerritory: 'आवंटित क्षेत्र',
  lastKnownSite: 'अंतिम ज्ञात स्थान',
  contactNumber: 'संपर्क नंबर',
  dailyAttendanceHistory: 'दैनिक उपस्थिति इतिहास',
  entriesCount: (count) => `${count} प्रविष्टियाँ`,
  noAttendanceYet: (name) =>
    `${name} के लिए अभी कोई उपस्थिति दर्ज नहीं है। आज की शिफ्ट शुरू करने के लिए ऊपर चेक-इन दबाएँ।`,
  employerNotePrefix: 'नियोक्ता टिप्पणी:',
  pendingReview: 'समीक्षा लंबित',
  activeShiftTag: 'सक्रिय',
  noOfficerSelectedAtt:
    "अभी कोई फील्ड ऑफिसर नहीं जोड़ा गया है — एडमिन / मैनेजर व्यू में 'नया ऑफिसर जोड़ें' पर क्लिक करके शुरू करें।",

  gpsTitle: 'जीपीएस रूट और यात्रा भत्ता (TA)',
  currentGps: 'वर्तमान जीपीएस',
  liveGpsActive: 'लाइव जीपीएस ट्रैकिंग चालू',
  enableGpsTracking: 'जीपीएस ट्रैकिंग शुरू करें',
  mapHeaderTitle: 'बैसवारा सोलर बेल्ट कॉरिडोर · रायबरेली / उन्नाव / लखनऊ साउथ',
  mapHeaderHint: 'निर्देशांक देखने के लिए किसी भी साइट पिन पर टैप करें',
  logVisitedStopTitle: 'विज़िट की गई सोलर साइट / डीलर स्टॉप दर्ज करें',
  resetStops: 'स्टॉप रीसेट करें',
  logStop: 'स्टॉप जोड़ें',
  gpsPing: 'जीपीएस पिंग',
  locating: 'लोकेशन खोज रहा है...',
  activeWaypoints: (count) => `सक्रिय रूट स्टॉप (${count})`,
  autoDistance: 'स्वचालित दूरी:',
  taCalculatorTitle: 'यात्रा भत्ता (TA) कैलकुलेटर',
  routeDescription: 'रूट का विवरण',
  routeDescPlaceholder: 'उदा. लालगंज मुख्यालय → रायबरेली डीलर विज़िट',
  distanceKmLabel: 'दूरी (km)',
  autoPlaceholder: (km) => `${km} (स्वचालित)`,
  ratePerKmLabel: 'दर (₹ / km)',
  dailyMealDaLabel: 'दैनिक / भोजन भत्ता (₹)',
  tollParkingLabel: 'टोल / पार्किंग (₹)',
  fuelKmRow: (km, rate) => `ईंधन / दूरी (${km} km × ₹${rate})`,
  dailyAllowanceRow: 'दैनिक / भोजन भत्ता (DA)',
  tollMiscRow: 'टोल / अन्य रसीदें',
  totalClaimableTa: 'कुल देय यात्रा भत्ता (TA)',
  submittingClaim: 'दावा भेजा जा रहा है...',
  submitTaClaimBtn: 'नियोक्ता को यात्रा भत्ता दावा भेजें',
  submittedTaClaimsTitle: 'जमा किए गए रूट और यात्रा भत्ता दावे',
  claimsCount: (count) => `${count} दावे`,
  noTaClaimsYet: (name) =>
    `${name} द्वारा अभी कोई यात्रा भत्ता दावा जमा नहीं किया गया है। ऊपर स्टॉप जोड़ें और दावा भेजें।`,
  stopsWord: 'स्टॉप',
  employerRemarkPrefix: 'नियोक्ता टिप्पणी:',
  noOfficerSelectedGps:
    "अभी कोई फील्ड ऑफिसर नहीं जोड़ा गया है — एडमिन / मैनेजर व्यू में 'नया ऑफिसर जोड़ें' पर क्लिक करके शुरू करें।",

  salesTitle: 'बिक्री डेटा और व्यक्तिगत प्रदर्शन',
  targetLabel: 'लक्ष्य',
  closeDealForm: 'फॉर्म बंद करें',
  logSolarDealBtn: 'नई सोलर बिक्री / पूछताछ दर्ज करें',
  newSolarEntryTitle: (name) => `नई सोलर पैनल ट्रेडिंग प्रविष्टि (${name})`,
  syncsLeaderboardHint: 'नियोक्ता लीडरबोर्ड में तुरंत सिंक होगा',
  customerNameLabel: 'ग्राहक / डीलर का नाम *',
  customerNamePlaceholder: 'उदा. अवध सोलर डिपो',
  customerSegmentLabel: 'ग्राहक श्रेणी',
  locationTownLabel: 'स्थान / शहर',
  solarProductLabel: 'सोलर उत्पाद श्रेणी',
  capacityKwLabel: 'क्षमता (kW)',
  dealValueLabel: 'डील राशि (₹ INR)',
  pipelineStageLabel: 'पाइपलाइन चरण',
  panelSpecNoteLabel: 'पैनल विवरण / नोट',
  panelSpecPlaceholder: 'उदा. 580Wp DCR पैलेट + 25% अग्रिम',
  saving: 'सहेजा जा रहा है...',
  saveSalesRecord: 'बिक्री रिकॉर्ड सहेजें',
  bookedCapacity: 'बुक की गई क्षमता',
  ofKwTarget: (pct, target) => `${target} kW लक्ष्य का ${pct}%`,
  bookedRevenue: 'बुक किया गया राजस्व',
  ofRevTarget: (pct, targetStr) => `${targetStr} लक्ष्य का ${pct}%`,
  conversionRateLabel: 'लीड-टू-ऑर्डर रूपांतरण',
  bookedOutOfLogged: (booked, total) => `${total} लीड्स में से ${booked} ऑर्डर बुक`,
  openPipelineValue: 'सक्रिय पाइपलाइन मूल्य',
  activeQuotesSurveys: (count) => `${count} सक्रिय कोटेशन व सर्वे`,
  comparisonChartTitle: 'व्यक्तिगत अधिकारी: बुक kW बनाम मासिक लक्ष्य',
  bookedKwLegend: 'बुक kW',
  targetKwLegend: 'लक्ष्य kW',
  officersDealsTab: (firstName) => `${firstName} की डील्स`,
  allAgencyDealsTab: (count) => `सभी एजेंसी डील्स (${count})`,
  searchSalesPlaceholder: 'ग्राहक, शहर, उत्पाद खोजें...',
  allProducts: 'सभी उत्पाद',
  allStages: 'सभी चरण',
  allDates: 'सभी तिथियाँ',
  last7Days: 'पिछले 7 दिन',
  last30Days: 'पिछले 30 दिन',
  noSalesMatch:
    'वर्तमान फ़िल्टर से कोई बिक्री रिकॉर्ड मेल नहीं खाता। फ़िल्टर हटाएँ या नई पूछताछ दर्ज करें।',
  verifiedLabel: 'सत्यापित',
  noOfficerSelectedSales:
    "अभी कोई फील्ड ऑफिसर नहीं जोड़ा गया है — एडमिन / मैनेजर व्यू में 'नया ऑफिसर जोड़ें' पर क्लिक करके शुरू करें।",

  empTitle: 'नियोक्ता लाइव कमांड डैशबोर्ड',
  empSubtitle: 'Baiswara Solar Agency · रियल-टाइम फील्ड फोर्स असेसमेंट एवं अनुमोदन',
  allFieldOfficers: (count) => `सभी फील्ड ऑफिसर्स (${count})`,
  inspectPrefix: 'निरीक्षण:',
  addFieldOfficerBtn: 'नया ऑफिसर जोड़ें',
  onboardOfficerTitle: 'नया सोलर फील्ड ऑफिसर जोड़ें',
  fullNameLabel: 'पूरा नाम *',
  empCodeLabel: 'कर्मचारी कोड',
  roleTitleLabel: 'पदनाम',
  territoryLabel: 'कार्यक्षेत्र',
  phoneLabel: 'फ़ोन नंबर',
  monthlyKwTargetLabel: 'मासिक kW लक्ष्य',
  monthlyRevTargetLabel: 'मासिक राजस्व लक्ष्य (₹)',
  addOfficerSubmit: 'ऑफिसर जोड़ें',
  officersOnDuty: 'ड्यूटी पर सक्रिय ऑफिसर',
  gpsTrackingLiveCount: (count) => `${count} लाइव जीपीएस ट्रैकिंग पर`,
  pendingApprovals: 'लंबित अनुमोदन',
  attAndTaCounts: (att, ta) => `${att} उपस्थिति · ${ta} यात्रा भत्ता दावे`,
  totalFieldTravelTa: 'कुल फील्ड दूरी व यात्रा भत्ता',
  totalTaPrefix: 'कुल TA:',
  agencyBookedSales: 'एजेंसी कुल बुक सोलर बिक्री',
  bookedSuffix: 'बुक',
  tabOverview: 'लाइव अवलोकन',
  tabAttendance: (pending) => `उपस्थिति (${pending})`,
  tabGpsTa: (pending) => `जीपीएस व भत्ता (${pending})`,
  tabSalesLeaderboard: 'बिक्री लीडरबोर्ड',
  tabAuditTrail: (count) => `ऑडिट लॉग (${count})`,
  liveStatusBoardTitle: 'फील्ड ऑफिसर लाइव स्थिति बोर्ड',
  clickOfficerFilter: 'फ़िल्टर करने के लिए अधिकारी चुनें',
  gpsLive: 'जीपीएस लाइव',
  gpsIdle: 'जीपीएस निष्क्रिय',
  realtimeActivityStream: 'रियल-टाइम फील्ड गतिविधि फ़ीड',
  viewAll: 'सभी देखें',
  attReviewQueueTitle: 'फील्ड ऑफिसर उपस्थिति समीक्षा सूची',
  recordsCount: (count) => `${count} रिकॉर्ड`,
  durationPrefix: 'अवधि:',
  verificationPrefix: 'सत्यापन:',
  employerRemarkPlaceholder: 'नियोक्ता टिप्पणी...',
  approveBtn: 'स्वीकृत करें',
  flagBtn: 'चिह्नित करें',
  taRatePolicyTitle: 'एजेंसी मानक यात्रा भत्ता (TA) दर सेटिंग',
  taRatePolicyDesc: 'फील्ड ऑफिसर TA कैलकुलेटर में स्वतः लागू होती है',
  perKmRateLabel: 'प्रति-किमी दर (₹)',
  dailyDaLabel: 'दैनिक भत्ता DA (₹)',
  updatePolicyBtn: 'दर अपडेट करें',
  taClaimsQueueTitle: 'यात्रा भत्ता (TA) अनुमोदन सूची',
  routePrefix: 'रूट:',
  noteNeftPlaceholder: 'टिप्पणी / NEFT संदर्भ...',
  reimburseBtn: 'भुगतान पूर्ण',
  queryBtn: 'प्रश्न पूछें',
  targetAttainmentChartTitle: 'व्यक्तिगत अधिकारी सोलर लक्ष्य प्राप्ति (kW)',
  leaderboardTitle: 'व्यक्तिगत कर्मचारी बिक्री प्रदर्शन लीडरबोर्ड',
  colRankOfficer: 'रैंक एवं अधिकारी',
  colBookedKw: 'बुक kW',
  colTargetKw: 'लक्ष्य kW',
  colBookedRev: 'बुक राजस्व',
  colConversion: 'रूपांतरण',
  colFieldKm: 'फील्ड KM',
  colTargets: 'लक्ष्य संपादन',
  saveBtn: 'सहेजें',
  adjustTargetBtn: 'लक्ष्य बदलें',
  allDealsVerifyTitle: 'सभी सोलर डील्स एवं नियोक्ता सत्यापन',
  dealsCount: (count) => `${count} डील्स`,
  officerPrefix: 'अधिकारी:',
  verifyDealBtn: 'डील सत्यापित करें',
  auditLogTitle: 'संपूर्ण समय-मुहर ऑपरेटिंग ऑडिट लॉग',
  eventsCount: (count) => `${count} गतिविधियाँ`,
  independentLangHint: 'स्वतंत्र भाषा चयन',
};

export const DICTIONARY: Record<AppLang, Translations> = {
  en: EN,
  hi: HI,
};

const EN_ENUM_MAP: Record<string, string> = {
  Inquiry: 'New Lead',
  'Site Survey': 'Site Survey Done',
  'Quote Sent': 'Quotation Sent',
  'Order Booked': 'Deal Closed',
  Queried: 'Rejected / Queried',
};

const HI_ENUM_MAP: Record<string, string> = {
  // Attendance / Officer Status
  'Checked In': 'पंच-इन (ऑन फील्ड)',
  'On Break': 'ब्रेक पर',
  'Checked Out': 'पंच-आउट',
  Late: 'विलंबित (Late)',
  Offline: 'अनुपस्थित / ऑफ़लाइन',
  Present: 'उपस्थित',
  Absent: 'अनुपस्थित',
  'On Field': 'फील्ड में',
  'In Field': 'फील्ड में',
  'At Home': 'घर पर',
  'Punched Out': 'पंच-आउट',

  // Shift Types
  'Field Visit': 'फील्ड विज़िट',
  'Dealer Meet': 'डीलर मीट',
  'Site Survey': 'साइट सर्वे पूर्ण',

  // Approvals & TA Status
  Pending: 'लंबित',
  Approved: 'स्वीकृत',
  Flagged: 'चिह्नित',
  Queried: 'अस्वीकृत / प्रश्नित',
  Reimbursed: 'भुगतान पूर्ण',

  // Sales Stages
  Inquiry: 'नई लीड',
  'Quote Sent': 'कोटेशन भेजा',
  'Order Booked': 'डील क्लोज़',

  // Customer Types
  Dealer: 'डीलर',
  Commercial: 'कमर्शियल',
  Residential: 'आवासीय',
  Agricultural: 'कृषि',

  // Audit Roles & Modules
  'Field Officer': 'फील्ड कर्मचारी',
  Employer: 'एडमिन / मैनेजर',
  Attendance: 'उपस्थिति',
  'GPS & TA': 'जीपीएस व भत्ता',
  Sales: 'बिक्री',
  Team: 'टीम',
  System: 'सिस्टम',
};

export function translateEnum(value: string, lang: AppLang): string {
  if (lang === 'en') return EN_ENUM_MAP[value] ?? value;
  return HI_ENUM_MAP[value] ?? value;
}
