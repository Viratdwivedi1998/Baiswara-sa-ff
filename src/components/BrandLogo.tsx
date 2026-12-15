import React, { useRef } from 'react';
import { Upload, X } from 'lucide-react';
import { useAgency } from '../context/AgencyContext';

interface BrandLogoProps {
  variant?: 'header' | 'sidebar' | 'splash';
  showUploadControl?: boolean;
}

/**
 * Displays the exact uploaded Baiswara Solar Agency logo without cropping,
 * stretching, or distortion (strict object-contain). Falls back to a clean,
 * crisp official wordmark emblem until a custom logo file is uploaded.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'header',
  showUploadControl = false,
}) => {
  const { customLogoUrl, setCustomLogoUrl, showToast, t, lang } = useAgency();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast(
        lang === 'hi'
          ? 'कृपया मान्य इमेज फ़ाइल (PNG, JPG, SVG, WebP) चुनें।'
          : 'Please select a valid image file (PNG, JPG, SVG, or WebP).',
        'error'
      );
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      showToast(
        lang === 'hi' ? 'लोगो फ़ाइल 4 MB से कम होनी चाहिए।' : 'Logo image must be under 4 MB.',
        'error'
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result) {
        setCustomLogoUrl(result);
        showToast(
          lang === 'hi'
            ? 'कंपनी लोगो हेडर, साइडबार और लॉगिन स्क्रीन पर अपडेट हो गया।'
            : 'Company logo updated cleanly across header, sidebar, and splash screen.'
        );
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const isDarkSurface = variant === 'sidebar';
  const heightClass =
    variant === 'splash'
      ? 'h-16 max-w-[260px]'
      : variant === 'sidebar'
      ? 'h-11 max-w-[200px]'
      : 'h-9 max-w-[160px]';

  return (
    <div className="flex items-center gap-3 min-w-0">
      {customLogoUrl ? (
        <div
          className={`flex items-center justify-start rounded-lg overflow-visible shrink-0 ${
            isDarkSurface ? 'bg-white px-2.5 py-1.5' : 'bg-transparent'
          }`}
        >
          <img
            src={customLogoUrl}
            alt="Baiswara Solar Agency Logo"
            referrerPolicy="no-referrer"
            className={`${heightClass} w-auto object-contain block select-none`}
          />
        </div>
      ) : (
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          {/* Crisp geometric solar grid crest — uncropped SVG with preserveAspectRatio */}
          <svg
            viewBox="0 0 44 44"
            preserveAspectRatio="xMidYMid meet"
            aria-label="Baiswara Solar Agency Emblem"
            className={`${
              variant === 'splash' ? 'w-12 h-12' : 'w-9 h-9'
            } shrink-0`}
          >
            <rect
              x="1"
              y="1"
              width="42"
              height="42"
              rx="10"
              fill={isDarkSurface ? '#1E293B' : '#0F172A'}
              stroke="#F59E0B"
              strokeWidth="2"
            />
            <circle cx="22" cy="16" r="5.5" fill="#F59E0B" />
            <path
              d="M22 6.5V9M14.2 9.8L16 11.6M29.8 9.8L28 11.6M11.5 16H14M30 16H32.5"
              stroke="#FBBF24"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M9.5 26H34.5L31.5 35.5H12.5L9.5 26Z"
              fill="#1E3A8A"
              stroke="#F59E0B"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M16.5 26V35.5M22 26V35.5M27.5 26V35.5M11 30.75H33"
              stroke="#93C5FD"
              strokeWidth="1.1"
            />
          </svg>
          <div className="min-w-0 leading-tight">
            <div
              className={`font-display font-extrabold tracking-tight whitespace-nowrap truncate ${
                variant === 'splash'
                  ? 'text-xl text-slate-900'
                  : isDarkSurface
                  ? 'text-[15px] text-white'
                  : 'text-sm sm:text-base text-slate-900'
              }`}
            >
              Baiswara S.A. FF
            </div>
            {variant !== 'header' && (
              <div
                className={`text-xs font-medium whitespace-nowrap truncate ${
                  isDarkSurface ? 'text-amber-400/90' : 'text-slate-500'
                }`}
              >
                Baiswara Solar Agency · {t.companyTagline}
              </div>
            )}
          </div>
        </div>
      )}

      {showUploadControl && (
        <div className="flex items-center gap-1.5 ml-auto shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isDarkSurface
                ? 'bg-slate-800 hover:bg-slate-700 text-amber-400 border border-slate-700'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
            }`}
            title={t.uploadLogo}
          >
            <Upload className="w-3.5 h-3.5" />
            {customLogoUrl ? t.changeLogo : t.uploadLogo}
          </button>
          {customLogoUrl && (
            <button
              type="button"
              onClick={() => {
                setCustomLogoUrl(null);
                showToast(
                  lang === 'hi'
                    ? 'डिफ़ॉल्ट कंपनी प्रतीक बहाल किया गया।'
                    : 'Restored default Baiswara Solar Agency emblem.'
                );
              }}
              className={`min-h-[36px] min-w-[36px] rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer ${
                isDarkSurface
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
              }`}
              title={t.removeLogoTitle}
              aria-label={t.removeLogoTitle}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
