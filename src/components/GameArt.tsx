import { useId } from 'react';
import type { GameArt as ArtKey } from '../data/content';

interface Palette {
  stroke: string;
  rgb: string;
  glow: string;
}

const PALETTE: Record<ArtKey, Palette> = {
  shield: { stroke: '#f2797f', rgb: '242, 121, 127', glow: 'rgba(242, 121, 127, 0.55)' },
  goat: { stroke: '#f0b24a', rgb: '240, 178, 74', glow: 'rgba(240, 178, 74, 0.5)' },
  wing: { stroke: '#a97bf0', rgb: '169, 123, 240', glow: 'rgba(169, 123, 240, 0.5)' },
  sword: { stroke: '#5cc8e8', rgb: '92, 200, 232', glow: 'rgba(92, 200, 232, 0.5)' },
  gun: { stroke: '#ff7a59', rgb: '255, 122, 89', glow: 'rgba(255, 122, 89, 0.55)' },
};

interface GameArtProps {
  art: ArtKey;
  className?: string;
}

export function GameArt({ art, className }: GameArtProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const haloId = `art-halo-${uid}`;
  const bladeId = `art-blade-${uid}`;
  const { stroke, rgb, glow } = PALETTE[art];

  return (
    <svg
      viewBox="0 0 64 64"
      role="presentation"
      aria-hidden="true"
      focusable="false"
      className={className}
      style={{ filter: `drop-shadow(0 0 5px ${glow}) drop-shadow(0 0 16px ${glow})` }}
    >
      <defs>
        <radialGradient id={haloId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={`rgb(${rgb})`} stopOpacity="0.46" />
          <stop offset="50%" stopColor={`rgb(${rgb})`} stopOpacity="0.18" />
          <stop offset="100%" stopColor={`rgb(${rgb})`} stopOpacity="0" />
        </radialGradient>
        {/* Blade sheen: white edge fading into the art colour. */}
        <linearGradient id={bladeId} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="46%" stopColor={`rgb(${rgb})`} stopOpacity="0.9" />
          <stop offset="100%" stopColor={`rgb(${rgb})`} stopOpacity="0.5" />
        </linearGradient>
      </defs>

      <circle cx="32" cy="32" r="32" fill={`url(#${haloId})`} className="art-halo" />

      {art === 'shield' ? (
        <g>
          <path
            d="M32 6 L53 14v19c0 12-8 19-21 25C19 52 11 45 11 33V14L32 6Z"
            fill="none"
            stroke={stroke}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path d="M34.5 19 26 34h6l-2.4 12L40 30h-6.2l.7-11Z" fill={stroke} stroke="none" opacity="0.95" />
        </g>
      ) : null}

      {art === 'goat' ? (
        <g>
          <path
            d="M32 7 52 18v24L32 53 12 42V18L32 7Z"
            fill="none"
            stroke={stroke}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M25.5 25c-3.4-3.4-4.6-6.8-3.2-10.4 3.6 1.4 6 4 7.4 7.6M38.5 25c3.4-3.4 4.6-6.8 3.2-10.4-3.6 1.4-6 4-7.4 7.6"
            fill="none"
            stroke={stroke}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle cx="25.6" cy="19" r="2.2" fill="none" stroke={stroke} strokeWidth="1.2" opacity="0.8" />
          <circle cx="38.4" cy="19" r="2.2" fill="none" stroke={stroke} strokeWidth="1.2" opacity="0.8" />
          <path
            d="M24 27.5c-2.8.4-4.8 1.6-6 3.6 2.2.6 4.4.2 6.2-1.2M40 27.5c2.8.4 4.8 1.6 6 3.6-2.2.6-4.4.2-6.2-1.2"
            fill="none"
            stroke={stroke}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M25 29c0-3.4 3.2-5.6 7-5.6s7 2.2 7 5.6c0 4.4-1.8 8.6-4.4 11.6-1 1.2-4.2 1.2-5.2 0C26.8 37.6 25 33.4 25 29Z"
            fill={stroke}
            stroke="none"
            opacity="0.95"
          />
          <circle cx="29.4" cy="28.4" r="1.5" fill="#1a1114" />
          <circle cx="34.6" cy="28.4" r="1.5" fill="#1a1114" />
          <ellipse cx="32" cy="36" rx="2.4" ry="1.8" fill="#1a1114" />
          <path d="M32 39.4c1.4 1.6 1.4 3.4 0 4.6-1.4-1.2-1.4-3 0-4.6Z" fill={stroke} stroke="none" />
        </g>
      ) : null}

      {art === 'wing' ? (
        <g>
          <circle cx="32" cy="32" r="20.5" fill="none" stroke={stroke} strokeWidth="3.2" />
          <path
            d="M31 40c-7 0-13.4-2.6-17-7.4 6.2-2.2 13.2-1.5 18.4 2.6M33 40c7 0 13.4-2.6 17-7.4-6.2-2.2-13.2-1.5-18.4 2.6"
            fill="none"
            stroke={stroke}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x="32"
            y="52"
            textAnchor="middle"
            fontSize="12"
            fontWeight="700"
            fill={stroke}
            fontFamily="system-ui, sans-serif"
          >
            V4
          </text>
        </g>
      ) : null}

      {art === 'sword' ? (
        <g>
          {/* Tech ring: a solid sweeping arc outside, a dotted ring inside. */}
          <circle cx="32" cy="32" r="25" fill="none" stroke={stroke} strokeWidth="2" opacity="0.28" />
          <circle
            cx="32"
            cy="32"
            r="25"
            fill="none"
            stroke={stroke}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeDasharray="26 131"
            className="art-ring"
          />
          <circle
            cx="32"
            cy="32"
            r="19.4"
            fill="none"
            stroke={stroke}
            strokeWidth="1.4"
            strokeDasharray="3 7"
            opacity="0.55"
            className="art-ring-b"
          />

          {/* Sword in the middle of the ring: blade up, tip near the top. */}
          <g className="art-sword">
            <path
              d="M32 11.2 L35.4 17.6 V37 H28.6 V17.6 Z"
              fill={`url(#${bladeId})`}
              stroke={stroke}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M32 14.4 V36.4"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.65"
            />
            <rect x="25.2" y="37" width="13.6" height="3.2" rx="1.6" fill={stroke} />
            <rect x="30.4" y="40.2" width="3.2" height="7.6" rx="1.6" fill={stroke} opacity="0.9" />
            <circle cx="32" cy="49.9" r="2.7" fill={stroke} />
          </g>

          {/* Shine streak across the blade, plus the modern "shing" sparks. */}
          <path
            className="art-slash"
            d="M21 36.5 L43 22.5"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            className="art-spark-a"
            d="M45.6 12.4 l1.4 3 3 1.4 -3 1.4 -1.4 3 -1.4 -3 -3 -1.4 3 -1.4 z"
            fill="#ffffff"
            opacity="0.9"
          />
          <path
            className="art-spark-b"
            d="M17.4 42.4 l1 2.2 2.2 1 -2.2 1 -1 2.2 -1 -2.2 -2.2 -1 2.2 -1 z"
            fill={stroke}
            opacity="0.85"
          />
        </g>
      ) : null}

      {art === 'gun' ? (
        <g className="art-gun">
          {/* Modern pistol silhouette: slide, barrel, grip, trigger, muzzle flash. */}
          <path
            d="M10 21h34a5 5 0 0 1 5 5v6a4 4 0 0 1-4 4H30l-2.6 5.6A5 5 0 0 1 22.8 44H17a4 4 0 0 1-4-4V21Z"
            fill="none"
            stroke={stroke}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path d="M13.5 26.5h25" fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
          <path
            d="M17.5 44 14 55c-.5 1.6.8 2.6 2.2 2.6h6.6c1.3 0 2-.7 2.4-2l2.6-11.6"
            fill="none"
            stroke={stroke}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M26 36.5c-2.4.4-3.8 1.7-3.9 3.7-.1 1.9 1.2 3.2 3.3 3.6"
            fill="none"
            stroke={stroke}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path className="art-flash" d="M50 27 58 22.5l-3 5 5.5 1.6-6 2.6 2.4 4.6-7-4.2Z" fill={stroke} opacity="0.9" />
        </g>
      ) : null}
    </svg>
  );
}
