export type GpsMode = 'live' | 'simulated';
export type GpsFallbackReason = 'gps_ok' | 'permission_blocked' | 'timeout' | 'unsupported';

export interface SafeGpsResult {
  lat: number;
  lng: number;
  mode: GpsMode;
  reason: GpsFallbackReason;
  accuracyMeters?: number;
  capturedAtIso: string;
}

/**
 * Captures browser geolocation with a strict timeout race and zero-crash fallback.
 * Never rejects, freezes, or throws if permissions are blocked, offline, or slow.
 */
export function captureSafeGps(
  fallbackLat: number,
  fallbackLng: number,
  timeoutMs = 3000
): Promise<SafeGpsResult> {
  const safeLat = Number.isFinite(fallbackLat) ? Number(fallbackLat.toFixed(5)) : 26.1568;
  const safeLng = Number.isFinite(fallbackLng) ? Number(fallbackLng.toFixed(5)) : 80.9682;

  return new Promise((resolve) => {
    const nowIso = new Date().toISOString();

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({
        lat: safeLat,
        lng: safeLng,
        mode: 'simulated',
        reason: 'unsupported',
        capturedAtIso: nowIso,
      });
      return;
    }

    let settled = false;
    const finish = (result: SafeGpsResult) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(hardTimer);
      resolve(result);
    };

    const hardTimer = window.setTimeout(() => {
      finish({
        lat: safeLat,
        lng: safeLng,
        mode: 'simulated',
        reason: 'timeout',
        capturedAtIso: new Date().toISOString(),
      });
    }, timeoutMs + 300);

    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(5));
          const lng = Number(pos.coords.longitude.toFixed(5));
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
            finish({
              lat: safeLat,
              lng: safeLng,
              mode: 'simulated',
              reason: 'timeout',
              capturedAtIso: new Date().toISOString(),
            });
            return;
          }
          finish({
            lat,
            lng,
            mode: 'live',
            reason: 'gps_ok',
            accuracyMeters: Number.isFinite(pos.coords.accuracy)
              ? Math.round(pos.coords.accuracy)
              : undefined,
            capturedAtIso: new Date().toISOString(),
          });
        },
        (err) => {
          const reason: GpsFallbackReason =
            err && err.code === 1
              ? 'permission_blocked'
              : err && err.code === 3
              ? 'timeout'
              : 'permission_blocked';
          finish({
            lat: safeLat,
            lng: safeLng,
            mode: 'simulated',
            reason,
            capturedAtIso: new Date().toISOString(),
          });
        },
        {
          enableHighAccuracy: false,
          timeout: timeoutMs,
          maximumAge: 60000,
        }
      );
    } catch {
      finish({
        lat: safeLat,
        lng: safeLng,
        mode: 'simulated',
        reason: 'unsupported',
        capturedAtIso: new Date().toISOString(),
      });
    }
  });
}

export function getGpsStatusText(
  mode: GpsMode,
  reason: GpsFallbackReason,
  lang: 'en' | 'hi'
): string {
  if (mode === 'live') {
    return lang === 'hi'
      ? 'लाइव डिवाइस GPS जुड़ा हुआ है'
      : 'Live Device GPS Connected';
  }
  if (reason === 'permission_blocked') {
    return lang === 'hi'
      ? 'GPS अनुमति बंद — सुरक्षित सिमुलेटेड GPS मोड सक्रिय'
      : 'GPS blocked — Safe Simulated GPS Mode active';
  }
  if (reason === 'timeout') {
    return lang === 'hi'
      ? 'GPS सिग्नल धीमा — सिमुलेटेड क्षेत्रीय GPS उपयोग में'
      : 'Weak GPS signal — Using Simulated Regional GPS';
  }
  return lang === 'hi'
    ? 'सिमुलेटेड GPS मोड सक्रिय (टेस्टिंग व डेस्कटॉप तैयार)'
    : 'Simulated GPS Mode active (ready for field/desktop)';
}
