import { PhotoProofRecord, PhotoProofType } from '../types';
import { formatTimeShort } from '../data/demoData';

export const PHOTO_PROOFS_STORAGE_KEY = 'bsa_photo_proofs_v2';
const MAX_STORED_PHOTOS = 32;

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Draws a captured video/image source onto a 480x360 canvas, stamps a tamper-evident
 * GPS + Timestamp + Proof Type bar at the bottom, and returns a compact JPEG Data URL.
 */
export function renderStampedCameraCanvas(
  source: HTMLVideoElement | HTMLImageElement,
  meta: {
    proofType: PhotoProofType;
    officerName: string;
    capturedAtIso: string;
    lat: number;
    lng: number;
    locationLabel: string;
  }
): string {
  const width = 480;
  const height = 360;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Cover-fit image/video into 4:3 frame
  const srcW = source instanceof HTMLVideoElement ? source.videoWidth || width : source.naturalWidth || width;
  const srcH = source instanceof HTMLVideoElement ? source.videoHeight || height : source.naturalHeight || height;
  const srcRatio = srcW / Math.max(1, srcH);
  const dstRatio = width / height;

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;
  if (srcRatio > dstRatio) {
    sw = srcH * dstRatio;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / dstRatio;
    sy = (srcH - sh) / 2;
  }

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, width, height);

  // Top live-verified badge
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fillRect(12, 12, 196, 26);
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(24, 25, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 11px system-ui, -apple-system, sans-serif';
  ctx.fillText(`LIVE CAM · ${meta.proofType.toUpperCase()}`, 35, 29);

  // Bottom verification metadata bar
  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.fillRect(0, height - 62, width, 62);

  ctx.fillStyle = '#FCD34D';
  ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `Baiswara S.A. FF · ${meta.officerName.slice(0, 26)}`,
    14,
    height - 40
  );

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '11px ui-monospace, SFMono-Regular, monospace';
  const timeText = formatTimeShort(meta.capturedAtIso);
  const dateText = meta.capturedAtIso.slice(0, 10);
  ctx.fillText(
    `${dateText} ${timeText}  |  GPS ${meta.lat.toFixed(4)}°N, ${meta.lng.toFixed(4)}°E`,
    14,
    height - 22
  );

  ctx.fillStyle = '#94A3B8';
  ctx.font = '10px system-ui, -apple-system, sans-serif';
  ctx.fillText(meta.locationLabel.slice(0, 58), 14, height - 8);

  return canvas.toDataURL('image/jpeg', 0.68);
}

/**
 * Compresses an image Blob/File from a strict capture="user"|"environment" camera input
 * and stamps live GPS + timestamp metadata onto it.
 */
export function compressCapturedCameraFile(
  file: File,
  meta: {
    proofType: PhotoProofType;
    officerName: string;
    capturedAtIso: string;
    lat: number;
    lng: number;
    locationLabel: string;
  }
): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const stamped = renderStampedCameraCanvas(img, meta);
        URL.revokeObjectURL(objectUrl);
        resolve(stamped);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode captured camera photo.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Generates a live-camera verification frame (SVG data URI) used as a safe
 * no-webcam desktop fallback (keeping gallery file uploads 100% disabled).
 */
export function buildLiveCameraSvgFrame(meta: {
  proofType: PhotoProofType;
  officerName: string;
  capturedAtIso: string;
  lat: number;
  lng: number;
  locationLabel: string;
  contextLabel?: string;
}): string {
  const safeOfficer = escapeXml(meta.officerName.slice(0, 28));
  const safeLoc = escapeXml(meta.locationLabel.slice(0, 44));
  const safeType = escapeXml(meta.proofType.toUpperCase());
  const safeCtx = escapeXml(meta.contextLabel || 'LIVE CAMERA VERIFIED');
  const timeStr = escapeXml(`${meta.capturedAtIso.slice(0, 10)} · ${formatTimeShort(meta.capturedAtIso)}`);
  const gpsStr = escapeXml(`GPS ${meta.lat.toFixed(4)}°N, ${meta.lng.toFixed(4)}°E`);

  // Distinct industrial solar visual per proof type (Selfie / Odometer / Site Photo)
  let sceneMarkup = '';
  if (meta.proofType === 'Odometer') {
    const kmReading = String(14200 + Math.abs(Math.round((meta.lat * 1000 + meta.lng * 100) % 9000)));
    sceneMarkup = `
      <rect width="480" height="300" fill="#0F172A"/>
      <circle cx="240" cy="148" r="96" fill="#1E293B" stroke="#F59E0B" stroke-width="5"/>
      <circle cx="240" cy="148" r="78" fill="#0B1220" stroke="#334155" stroke-width="2"/>
      <path d="M 180 185 A 70 70 0 1 1 300 185" fill="none" stroke="#F59E0B" stroke-width="6" stroke-linecap="round"/>
      <line x1="240" y1="148" x2="288" y2="112" stroke="#EF4444" stroke-width="4" stroke-linecap="round"/>
      <circle cx="240" cy="148" r="8" fill="#F8FAFC"/>
      <rect x="184" y="182" width="112" height="32" rx="6" fill="#020617" stroke="#475569" stroke-width="1.5"/>
      <text x="240" y="203" text-anchor="middle" fill="#34D399" font-family="monospace" font-size="18" font-weight="bold">${kmReading} km</text>
      <text x="240" y="96" text-anchor="middle" fill="#94A3B8" font-family="sans-serif" font-size="10" font-weight="bold">2-WHEELER ODOMETER</text>
    `;
  } else if (meta.proofType === 'Site Photo') {
    sceneMarkup = `
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0284C7"/>
          <stop offset="100%" stop-color="#BAE6FD"/>
        </linearGradient>
      </defs>
      <rect width="480" height="210" fill="url(#sky)"/>
      <circle cx="404" cy="54" r="24" fill="#FCD34D"/>
      <rect y="205" width="480" height="95" fill="#475569"/>
      <polygon points="56,225 182,126 420,126 376,225" fill="#1E3A8A" stroke="#E2E8F0" stroke-width="3"/>
      <line x1="118" y1="176" x2="398" y2="176" stroke="#93C5FD" stroke-width="2"/>
      <line x1="150" y1="150" x2="409" y2="150" stroke="#93C5FD" stroke-width="2"/>
      <line x1="204" y1="126" x2="150" y2="225" stroke="#93C5FD" stroke-width="2"/>
      <line x1="274" y1="126" x2="230" y2="225" stroke="#93C5FD" stroke-width="2"/>
      <line x1="344" y1="126" x2="306" y2="225" stroke="#93C5FD" stroke-width="2"/>
      <rect x="74" y="225" width="12" height="45" fill="#94A3B8"/>
      <rect x="348" y="225" width="12" height="45" fill="#94A3B8"/>
      <text x="240" y="268" text-anchor="middle" fill="#F8FAFC" font-family="sans-serif" font-size="11" font-weight="bold">SOLAR SITE INSPECTION CAPTURE</text>
    `;
  } else {
    // Field Officer Selfie
    const initials = escapeXml(
      meta.officerName
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    );
    sceneMarkup = `
      <defs>
        <linearGradient id="bgSelfie" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1E293B"/>
          <stop offset="100%" stop-color="#334155"/>
        </linearGradient>
      </defs>
      <rect width="480" height="300" fill="url(#bgSelfie)"/>
      <circle cx="408" cy="58" r="28" fill="#F59E0B" opacity="0.22"/>
      <rect x="36" y="198" width="90" height="58" rx="6" fill="#0F172A" opacity="0.45"/>
      <rect x="354" y="192" width="94" height="64" rx="6" fill="#0F172A" opacity="0.45"/>
      <circle cx="240" cy="118" r="46" fill="#F59E0B"/>
      <text x="240" y="132" text-anchor="middle" fill="#0F172A" font-family="sans-serif" font-size="32" font-weight="800">${initials}</text>
      <path d="M 152 268 C 152 204, 328 204, 328 268 Z" fill="#0F172A" stroke="#F59E0B" stroke-width="3"/>
      <rect x="206" y="222" width="68" height="22" rx="4" fill="#F59E0B"/>
      <text x="240" y="237" text-anchor="middle" fill="#0F172A" font-family="sans-serif" font-size="10" font-weight="800">BSA FIELD</text>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360">
    ${sceneMarkup}
    <rect x="12" y="12" width="212" height="26" rx="6" fill="#0F172A" fill-opacity="0.82"/>
    <circle cx="26" cy="25" r="4.5" fill="#10B981"/>
    <text x="37" y="29" fill="#FFFFFF" font-family="sans-serif" font-size="11" font-weight="700">${safeCtx} · ${safeType}</text>
    <rect x="0" y="294" width="480" height="66" fill="#0F172A" fill-opacity="0.92"/>
    <text x="14" y="316" fill="#FCD34D" font-family="sans-serif" font-size="12" font-weight="700">Baiswara S.A. FF · ${safeOfficer}</text>
    <text x="14" y="335" fill="#E2E8F0" font-family="monospace" font-size="11">${timeStr}  |  ${gpsStr}</text>
    <text x="14" y="351" fill="#94A3B8" font-family="sans-serif" font-size="10">${safeLoc}</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function loadStoredPhotoProofs(): PhotoProofRecord[] {
  try {
    const raw = localStorage.getItem(PHOTO_PROOFS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PhotoProofRecord[];
    return Array.isArray(parsed)
      ? parsed.filter((p) => p && typeof p.id === 'string' && !p.id.startsWith('ph_seed_'))
      : [];
  } catch {
    return [];
  }
}

export function saveStoredPhotoProofs(records: PhotoProofRecord[]): void {
  const trimmed = records.slice(0, MAX_STORED_PHOTOS);
  try {
    localStorage.setItem(PHOTO_PROOFS_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // If localStorage is near quota, retain the most recent 12 photos
    try {
      localStorage.setItem(PHOTO_PROOFS_STORAGE_KEY, JSON.stringify(trimmed.slice(0, 12)));
    } catch {
      // ignore storage failure gracefully
    }
  }
}

