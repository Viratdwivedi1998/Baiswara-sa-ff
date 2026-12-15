import React, { useMemo, useState } from 'react';
import { Crosshair, ZoomIn, ZoomOut } from 'lucide-react';
import { BAISWARA_SITES } from '../data/demoData';
import { useAgency } from '../context/AgencyContext';
import { FieldOfficer } from '../types';

export interface RouteStop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  timeLabel?: string;
}

interface SolarRouteMapProps {
  mode: 'single-route' | 'fleet';
  stops?: RouteStop[];
  officers?: FieldOfficer[];
  highlightedOfficerId?: string;
  onSelectSite?: (site: { name: string; lat: number; lng: number }) => void;
  heightClass?: string;
}

// Bounding box covering Unnao – Bighapur – Lalganj – Dalmau – Raebareli – Salon – Mohanlalganj
const MIN_LAT = 25.95;
const MAX_LAT = 26.76;
const MIN_LNG = 80.38;
const MAX_LNG = 81.55;

function projectToSvg(lat: number, lng: number): { x: number; y: number } {
  const clampedLat = Math.min(MAX_LAT, Math.max(MIN_LAT, lat));
  const clampedLng = Math.min(MAX_LNG, Math.max(MIN_LNG, lng));
  const x = 60 + ((clampedLng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * 680;
  const y = 380 - ((clampedLat - MIN_LAT) / (MAX_LAT - MIN_LAT)) * 330;
  return { x, y };
}

export const SolarRouteMap: React.FC<SolarRouteMapProps> = ({
  mode,
  stops = [],
  officers = [],
  highlightedOfficerId,
  onSelectSite,
  heightClass = 'h-[320px] sm:h-[360px]',
}) => {
  const { t } = useAgency();
  const [zoom, setZoom] = useState<number>(1);
  const [selectedLabel, setSelectedLabel] = useState<string>('');

  const polylinePoints = useMemo(() => {
    if (stops.length < 2) return '';
    return stops
      .map((s) => {
        const pt = projectToSvg(s.lat, s.lng);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');
  }, [stops]);

  const nh31Path = useMemo(() => {
    const pts = [
      projectToSvg(26.5393, 80.4878), // Unnao
      projectToSvg(26.3516, 80.6845), // Bighapur
      projectToSvg(26.1568, 80.9682), // Lalganj HQ
      projectToSvg(26.2309, 81.2409), // Raebareli
      projectToSvg(26.0281, 81.4526), // Salon
    ];
    return pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  }, []);

  const nh30Path = useMemo(() => {
    const pts = [
      projectToSvg(26.6879, 80.9852), // Mohanlalganj
      projectToSvg(26.4723, 81.1166), // Bachhrawan
      projectToSvg(26.2309, 81.2409), // Raebareli
      projectToSvg(26.0685, 81.0315), // Dalmau
    ];
    return pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  }, []);

  return (
    <div className="relative bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden select-none">
      {/* Map Header Overlay */}
      <div className="px-4 py-2.5 bg-slate-950/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="font-semibold text-white">{t.mapHeaderTitle}</div>
        <div className="font-mono-tabular text-slate-400">
          {selectedLabel || t.mapHeaderHint}
        </div>
      </div>

      {/* Interactive SVG Geospatial Canvas */}
      <div className={`relative w-full ${heightClass} overflow-hidden bg-[#0B1324]`}>
        <svg
          viewBox="0 0 800 420"
          className="w-full h-full transition-transform duration-200 ease-out"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
          role="img"
          aria-label="Interactive Baiswara Solar Agency route map"
        >
          {/* Lat/Lng Grid */}
          {[80, 160, 240, 320, 400, 480, 560, 640, 720].map((gx) => (
            <line
              key={`vx-${gx}`}
              x1={gx}
              y1={20}
              x2={gx}
              y2={400}
              stroke="#1E293B"
              strokeWidth="1"
              strokeDasharray="3 5"
            />
          ))}
          {[70, 140, 210, 280, 350].map((gy) => (
            <line
              key={`hy-${gy}`}
              x1={30}
              y1={gy}
              x2={770}
              y2={gy}
              stroke="#1E293B"
              strokeWidth="1"
              strokeDasharray="3 5"
            />
          ))}

          {/* Ganga River Belt subtle reference arc */}
          <path
            d="M 40 315 Q 240 390 440 355 T 760 395"
            fill="none"
            stroke="#1D4ED8"
            strokeOpacity="0.28"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <text
            x="335"
            y="383"
            fill="#60A5FA"
            fillOpacity="0.45"
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
          >
            Ganga Corridor (Dalmau)
          </text>

          {/* Regional Highway Corridors */}
          <path
            d={nh31Path}
            fill="none"
            stroke="#334155"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={nh30Path}
            fill="none"
            stroke="#334155"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Base Regional Solar Sites / Dealers */}
          {BAISWARA_SITES.map((site) => {
            const pt = projectToSvg(site.lat, site.lng);
            const isHq = site.type === 'Agency HQ';
            return (
              <g
                key={site.id}
                className="cursor-pointer"
                onClick={() => {
                  setSelectedLabel(
                    `${site.name} (${site.lat.toFixed(4)}°N, ${site.lng.toFixed(4)}°E)`
                  );
                  if (onSelectSite) {
                    onSelectSite({ name: `${site.name}, ${site.town}`, lat: site.lat, lng: site.lng });
                  }
                }}
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHq ? 7 : 5}
                  fill={isHq ? '#F59E0B' : '#475569'}
                  stroke={isHq ? '#FEF3C7' : '#94A3B8'}
                  strokeWidth="2"
                />
                <text
                  x={pt.x + 10}
                  y={pt.y + 4}
                  fill={isHq ? '#FCD34D' : '#94A3B8'}
                  fontSize={isHq ? '11' : '10'}
                  fontWeight={isHq ? '700' : '500'}
                  fontFamily="Public Sans, sans-serif"
                >
                  {isHq ? 'HQ · Lalganj' : site.town.split(',')[0]}
                </text>
              </g>
            );
          })}

          {/* Single Officer Route Mode */}
          {mode === 'single-route' && stops.length > 0 && (
            <>
              {polylinePoints && (
                <polyline
                  points={polylinePoints}
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {stops.map((stop, idx) => {
                const pt = projectToSvg(stop.lat, stop.lng);
                const isLast = idx === stops.length - 1;
                return (
                  <g
                    key={stop.id}
                    className="cursor-pointer"
                    onClick={() =>
                      setSelectedLabel(
                        `Stop ${idx + 1}: ${stop.name} (${stop.lat.toFixed(4)}, ${stop.lng.toFixed(4)})`
                      )
                    }
                  >
                    {isLast && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={16}
                        fill="#F59E0B"
                        fillOpacity="0.2"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={10}
                      fill={isLast ? '#F59E0B' : '#0F172A'}
                      stroke="#F59E0B"
                      strokeWidth="2.5"
                    />
                    <text
                      x={pt.x}
                      y={pt.y + 3.5}
                      textAnchor="middle"
                      fill={isLast ? '#0F172A' : '#FEF3C7'}
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {idx + 1}
                    </text>
                  </g>
                );
              })}
            </>
          )}

          {/* Employer Live Fleet Mode */}
          {mode === 'fleet' &&
            officers.map((off) => {
              const pt = projectToSvg(off.lastLat, off.lastLng);
              const isSelected = highlightedOfficerId === off.id;
              const fill =
                off.trackingActive
                  ? '#10B981'
                  : off.activeStatus === 'On Break'
                  ? '#F59E0B'
                  : '#64748B';
              const initials = off.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2);

              return (
                <g
                  key={off.id}
                  className="cursor-pointer"
                  onClick={() =>
                    setSelectedLabel(
                      `${off.name} · ${off.lastLocationName} (${off.lastLat.toFixed(4)}, ${off.lastLng.toFixed(4)})`
                    )
                  }
                >
                  {(off.trackingActive || isSelected) && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 22 : 17}
                      fill={fill}
                      fillOpacity="0.22"
                    />
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={12}
                    fill={fill}
                    stroke={isSelected ? '#FFFFFF' : '#0F172A'}
                    strokeWidth={isSelected ? '3' : '2'}
                  />
                  <text
                    x={pt.x}
                    y={pt.y + 4}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="9.5"
                    fontWeight="700"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {initials}
                  </text>
                  <rect
                    x={pt.x - 42}
                    y={pt.y - 31}
                    width="84"
                    height="16"
                    rx="4"
                    fill="#0F172A"
                    fillOpacity="0.9"
                    stroke={fill}
                    strokeWidth="1"
                  />
                  <text
                    x={pt.x}
                    y={pt.y - 20}
                    textAnchor="middle"
                    fill="#F8FAFC"
                    fontSize="9"
                    fontWeight="600"
                    fontFamily="Public Sans, sans-serif"
                  >
                    {off.name.split(' ')[0]}
                  </text>
                </g>
              );
            })}

          {/* Coordinate Legend */}
          <text
            x="16"
            y="406"
            fill="#64748B"
            fontSize="9.5"
            fontFamily="IBM Plex Mono, monospace"
          >
            25.95°N–26.76°N · 80.38°E–81.55°E · WGS84 Regional Projection
          </text>
        </svg>

        {/* Map Zoom Controls */}
        <div className="absolute bottom-3 right-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
            className="w-9 h-9 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
            aria-label="Zoom in map"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.9, Number((z - 0.15).toFixed(2))))}
            className="w-9 h-9 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
            aria-label="Zoom out map"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="w-9 h-9 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-amber-400 flex items-center justify-center cursor-pointer"
            aria-label="Reset map zoom"
          >
            <Crosshair className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
