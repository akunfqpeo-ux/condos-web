import { useEffect, useId, useRef, useState, type PointerEvent } from 'react';
import { cn } from '../lib/cn';

interface CatMarkProps {
  size?: number;
  orbits?: boolean;
  className?: string;
  speech?: boolean;
  lines?: readonly string[];
  greetOnMount?: boolean;
  /**
   * Pull-to-play is opt-in. Only the mark on the home page can be dragged; the
   * copies inside the username gate and the menu drawer stay put, so the mark
   * can never be pulled out of a panel.
   */
  draggable?: boolean;
}

interface Line {
  /** What the cat says. One line per poke, cycling in order. */
  text: string;
}

/**
 * Tsundere lines for the Condos cat: the bubble text only, in romaji (no
 * Japanese script, no audio). The reaction on the logo uses the same index, so
 * the bubble and the hop always happen together.
 */
const POKE_LINES: readonly Line[] = [
  { text: '~hmphh. Not like I care~' },
  { text: "~miaw! Baka, don't poke me!" },
  { text: '~hmphh... fine. A little.' },
  { text: "~nya? Don't get the wrong idea!" },
  { text: '~hmphh! So annoying, baka!' },
  { text: '~miaw... go play already!' },
];

/** Bubble hold time. There is no audio, so every line uses the same slot. */
const LINE_MS_PLAIN = 2600;

const SPARK = 'M0 -7 L1.9 -1.9 L7 0 L1.9 1.9 L0 7 L-1.9 1.9 L-7 0 L-1.9 -1.9 Z';
const PUFF =
  'M-9 -2 C-10 -7 -4 -10 0 -8 C4 -11 11 -7 10 -2 C14 1 12 7 7 6 C5 10 -2 10 -4 6 C-9 8 -13 3 -9 -2 Z';

/* ------------------------------------------------------------------ *
 * Drag feel: the mark can be pulled left/right AND up/down, so it    *
 * also reaches up-right and up-left. It follows the finger, shears   *
 * like a rubber toy (horizontal pull only, same as before), swaps to *
 * a flustered "><" face while pulled and springs back on release.    *
 * ------------------------------------------------------------------ */
const DRAG_START_PX = 5;
const DRAG_GAIN = 0.9;
const DRAG_MAX_PX = 96;
const DRAG_MAX_Y_PX = 96;
const DRAG_SKEW_PER_PX = 0.2;
/** Free space kept between the mark and the edge of the screen, in px. */
const DRAG_EDGE_PX = 16;

/**
 * The Condos cat mark, measured pixel by pixel from the live logo:
 *
 * - ARCH: an open arch. The two legs are vertical at x 50.2 / 149.8 with
 *   round caps at y 178.5 and nothing closes the chin, so the bottom between
 *   the legs stays empty. The dome is flat between x 86 and 114 at y 82.5 and
 *   turns down through a wide shoulder.
 * - EARS: two SEPARATE pieces, exactly like the live mark. Each ear is its
 *   own thick "Λ": apex at (60, 58) / (140, 58), an outer edge that curves
 *   down and merges tangentially INTO the arch leg (so its round cap sits
 *   inside the leg stroke and never pokes out at the bottom — the old
 *   straight outer leg stopped mid-shoulder and left a visible lump), and an
 *   inner leg at 45 degrees that stops on the dome, which leaves the small
 *   notch between ear and skull that the reference logo has.
 */
const ARCH =
  'M50.2 178.5 L50.2 122 C50.2 101 64 84 86 82.5 L114 82.5 ' +
  'C136 84 149.8 101 149.8 122 L149.8 178.5';
const EAR_L = 'M50.2 138 C50.2 110 53 82 60 58 L82.5 80.5';
const EAR_R = 'M149.8 138 C149.8 110 147 82 140 58 L117.5 80.5';

/** Shared stroke weight of every part of the mark, in viewBox units. */
const STROKE = 15.5;

/** Respect both the app preference and the OS one before animating. */
function reduceMotion(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.dataset.reduceMotion === 'true') {
    return true;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return false;
}

/**
 * How far the mark may be pulled sideways inside `room` pixels.
 *
 * The horizontal pull also shears the mark, and a sheared box is wider than an
 * upright one: the top edge moves another height * tan(skew) to the side. So
 * the travel is solved against the room that is left, instead of being capped
 * at a fixed number — otherwise the pulled mark would poke out of the viewport
 * and make the whole page horizontally scrollable.
 */
function travelLimit(room: number, height: number, soft: boolean): number {
  if (room <= 0) return 0;
  const cap = Math.min(DRAG_MAX_PX, room);
  const k = DRAG_SKEW_PER_PX * (soft ? 0.4 : 1) * (Math.PI / 180);
  let low = 0;
  let high = cap;
  for (let i = 0; i < 14; i += 1) {
    const mid = (low + high) / 2;
    const reach = mid + height * Math.tan(k * mid);
    if (reach <= room) low = mid;
    else high = mid;
  }
  return low;
}

export function CatMark({
  size = 44,
  orbits = true,
  className,
  speech = false,
  lines,
  greetOnMount = false,
  draggable = false,
}: CatMarkProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const strokeId = `cat-stroke-${uid}`;
  const glowId = `cat-glow-${uid}`;

  const plain = lines !== undefined && lines.length > 0;
  const count = plain ? (lines?.length ?? 0) : POKE_LINES.length;

  const [bubble, setBubble] = useState<{ line: Line; hold: number } | null>(null);
  const [taps, setTaps] = useState(0);
  const [drag, setDrag] = useState<{ active: boolean; dx: number; dy: number; soft: boolean }>({
    active: false,
    dx: 0,
    dy: 0,
    soft: false,
  });
  const timer = useRef<number | null>(null);
  const cursor = useRef(greetOnMount ? 0 : Math.floor(Math.random() * count));
  const wrapRef = useRef<HTMLSpanElement>(null);
  const dragRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    moved: boolean;
    soft: boolean;
    /* How far the mark may travel from where it started, per direction. */
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  } | null>(null);
  const movedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  const greeted = useRef(false);
  useEffect(() => {
    if (!speech || !greetOnMount || greeted.current || count === 0) return;
    greeted.current = true;
    speak();
  }, []);

  function speak() {
    if (count === 0) return;
    const index = cursor.current % count;
    cursor.current += 1;

    let line: Line;

    if (plain) {
      line = { text: lines?.[index] ?? '' };
    } else {
      line = POKE_LINES[index] ?? { text: '' };
    }

    /* No audio: the cat only mimes the line. Every bubble stays up for the
       same fixed hold, so nothing is timed against a clip any more. */
    const hold = LINE_MS_PLAIN;

    setBubble({ line, hold });
    setTaps((value) => value + 1);

    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setBubble(null);
    }, hold);
  }

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    /* Drag is opt-in: only the home page mark carries the prop. */
    if (!draggable) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    movedRef.current = false;

    const soft = reduceMotion();
    /* Measure once, at grab time: the mark may only move inside the free space
       around it, so a long pull stops at the screen edge instead of pushing
       the document wider. */
    const rect = wrapRef.current?.getBoundingClientRect();
    let maxX = DRAG_MAX_PX;
    let minX = -DRAG_MAX_PX;
    let maxY = DRAG_MAX_Y_PX;
    let minY = -DRAG_MAX_Y_PX;
    if (rect) {
      const roomRight = window.innerWidth - rect.right - DRAG_EDGE_PX;
      const roomLeft = rect.left - DRAG_EDGE_PX;
      const roomDown = window.innerHeight - rect.bottom - DRAG_EDGE_PX;
      const roomUp = rect.top - DRAG_EDGE_PX;
      maxX = travelLimit(roomRight, rect.height, soft);
      minX = -travelLimit(roomLeft, rect.height, soft);
      maxY = Math.max(0, Math.min(DRAG_MAX_Y_PX, roomDown));
      minY = -Math.max(0, Math.min(DRAG_MAX_Y_PX, roomUp));
    }

    dragRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      soft,
      minX,
      maxX,
      minY,
      maxY,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* capture is a nicety, not a requirement */
    }
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const state = dragRef.current;
    if (state === null || state.id !== event.pointerId) return;
    const rawX = event.clientX - state.startX;
    const rawY = event.clientY - state.startY;
    if (!state.moved && Math.hypot(rawX, rawY) < DRAG_START_PX) return;
    state.moved = true;
    movedRef.current = true;
    const pulledX = Math.max(state.minX, Math.min(state.maxX, rawX * DRAG_GAIN));
    const pulledY = Math.max(state.minY, Math.min(state.maxY, rawY * DRAG_GAIN));
    setDrag({ active: true, dx: pulledX, dy: pulledY, soft: state.soft });
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>) {
    const state = dragRef.current;
    if (state === null || state.id !== event.pointerId) return;
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
    setDrag({ active: false, dx: 0, dy: 0, soft: state.soft });
  }

  function handleClick() {
    /* A drag always ends with a click event. Swallow it, so pulling the cat
       never pokes it (and never opens a bubble). */
    if (movedRef.current) {
      movedRef.current = false;
      return;
    }
    speak();
  }

  const talking = bubble !== null;
  const dragging = drag.active && (drag.dx !== 0 || drag.dy !== 0);
  const soft = drag.soft;
  const skew = dragging ? -drag.dx * DRAG_SKEW_PER_PX * (soft ? 0.4 : 1) : 0;

  return (
    <span
      ref={wrapRef}
      /* cat-drag: touch-action: none plus no text selection, so pulling the
         mark can never scroll, pan or select the page behind it. */
      className={cn(
        'relative inline-flex items-center justify-center',
        draggable && 'cat-drag select-none',
      )}
      style={
        draggable
          ? {
              transform: `translate(${drag.dx.toFixed(2)}px, ${drag.dy.toFixed(2)}px) skewX(${skew.toFixed(2)}deg)`,
              transformOrigin: '50% 100%',
              transition: drag.active
                ? 'none'
                : soft
                  ? 'transform 0.2s linear'
                  : 'transform 0.55s cubic-bezier(0.34, 1.56, 0.64, 1)',
            }
          : undefined
      }
    >
      <button
        type="button"
        onClick={handleClick}
        {...(draggable
          ? {
              onPointerDown,
              onPointerMove,
              onPointerUp: endDrag,
              onPointerCancel: endDrag,
              onLostPointerCapture: endDrag,
            }
          : {})}
        aria-label="Pet the Condos cat"
        /* touch-action: none — the mark can be pulled up/down too, so the
           browser must not scroll the page while a drag is in progress. That
           page scroll was what made the fixed background look like it was
           being dragged along. */
        style={draggable ? { touchAction: 'none' } : undefined}
        className={cn(
          'rounded-full',
          draggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer',
          taps > 0 && (taps % 2 === 1 ? 'anim-poke-a' : 'anim-poke-b'),
        )}
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 200 200"
          role="presentation"
          aria-hidden="true"
          focusable="false"
          /* A drag gesture must never turn into a native drag of the artwork. */
          onDragStart={(event) => event.preventDefault()}
          className={className}
        >
          <defs>
            <linearGradient id={strokeId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f6c2cb" />
              <stop offset="45%" stopColor="#f4f1ff" />
              <stop offset="100%" stopColor="#b9a7ff" />
            </linearGradient>
            <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#e58a96" stopOpacity="0.5" />
              <stop offset="55%" stopColor="#b9a7ff" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#b9a7ff" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Glow swells while the bubble is up. */}
          <circle
            cx="100"
            cy="112"
            r="86"
            fill={`url(#${glowId})`}
            className={cn('cat-logo-glow', talking && 'cat-logo-glow-on')}
          />

          {orbits ? (
            <g
              className={cn('cat-orbit-ring', talking && 'cat-orbit-ring-on')}
              stroke={`url(#${strokeId})`}
              fill="none"
              strokeWidth="2.1"
              strokeLinecap="round"
            >
              <g className="orbit orbit-a">
                <ellipse cx="100" cy="116" rx="82" ry="32" strokeDasharray="150 380" opacity="0.85" />
                <ellipse cx="100" cy="116" rx="82" ry="32" opacity="0.16" />
              </g>
              <g className="orbit orbit-b">
                <ellipse cx="100" cy="116" rx="76" ry="28" strokeDasharray="110 380" opacity="0.7" />
                <ellipse cx="100" cy="116" rx="76" ry="28" opacity="0.12" />
              </g>
              <g className="orbit orbit-c">
                <ellipse cx="100" cy="116" rx="68" ry="44" strokeDasharray="90 350" opacity="0.55" />
              </g>
            </g>
          ) : null}

          {/* Body: a small hop on every poke, then a steady wobble while it speaks. */}
          <g key={taps} className="cat-logo-hop">
            <g className={cn('cat-breathe', talking && 'cat-logo-talk')}>
              {/* Arch + two separate ears: one stroke style, three paths. */}
              <g
                fill="none"
                stroke={`url(#${strokeId})`}
                strokeWidth={STROKE}
                strokeLinejoin="round"
                strokeLinecap="round"
              >
                <path d={ARCH} />
                <path d={EAR_L} />
                <path d={EAR_R} />
              </g>

              {/* Face. Resting: two rounded pills, 16.4 x 24, centred at x 80
                  and 120 with 40 between them — the proportions of the live
                  mark. While a line is up they swap to two happy arches and a
                  small ω mouth appears. While the mark is being pulled it
                  squeezes its eyes shut (><) and blushes, like the live logo
                  when you drag it. */}
              {dragging ? (
                <g key="drag-face" className="cat-logo-face">
                  <g
                    fill="none"
                    stroke={`url(#${strokeId})`}
                    strokeWidth="7.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M72 124.6 L86 133.4 L72 142.2" />
                    <path d="M128 124.6 L114 133.4 L128 142.2" />
                  </g>
                  <g fill="#f28ba0" opacity="0.45">
                    <ellipse cx="70" cy="152" rx="9" ry="5" />
                    <ellipse cx="130" cy="152" rx="9" ry="5" />
                  </g>
                </g>
              ) : talking ? (
                <g key={`face-${taps}`} className="cat-logo-face">
                  <g
                    fill="none"
                    stroke={`url(#${strokeId})`}
                    strokeWidth="8"
                    strokeLinecap="round"
                  >
                    <path d="M71.2 139 Q80 124.4 88.8 139" />
                    <path d="M111.2 139 Q120 124.4 128.8 139" />
                  </g>
                  <path
                    d="M86 151 Q93 160 100 151 Q107 160 114 151"
                    fill="none"
                    stroke={`url(#${strokeId})`}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                </g>
              ) : (
                <g key={`eyes-${taps}`} className="cat-logo-eyes">
                  <rect x="71.8" y="118.5" width="16.4" height="24" rx="8.2" fill={`url(#${strokeId})`} />
                  <rect x="111.8" y="118.5" width="16.4" height="24" rx="8.2" fill={`url(#${strokeId})`} />
                </g>
              )}

              {/* Whiskers: two per side, starting on the leg and reaching out
                  to x 18, sitting low on the cheek like the live mark. */}
              <g
                className="cat-whisker"
                stroke={`url(#${strokeId})`}
                strokeWidth="5"
                strokeLinecap="round"
                opacity="0.55"
              >
                <path d="M48 147 L20 140M48 167 L20 160" />
                <path d="M152 147 L180 140M152 167 L180 160" />
              </g>
            </g>
          </g>

          {/* Tsundere huff: a puff cloud plus sparkles, one burst per poke. */}
          {talking ? (
            <g key={`burst-${taps}`}>
              <g transform="translate(162 74)">
                <g className="cat-puff">
                  <path d={PUFF} fill="#f6c2cb" opacity="0.75" />
                </g>
              </g>
              <g transform="translate(36 62)">
                <path className="cat-spark-pop" d={SPARK} fill="#f6c2cb" />
              </g>
              <g transform="translate(166 148)">
                <path className="cat-spark-pop" d={SPARK} fill="#b9a7ff" />
              </g>
              <g transform="translate(30 146)">
                <path className="cat-spark-pop" d={SPARK} fill="#e58a96" />
              </g>
            </g>
          ) : null}
        </svg>
      </button>

      {/* Speech bubble: a translucent cloud pinned to the top-right of the head.
          Absolute on purpose, so it never pushes the cat down and the layout
          does not jump when it appears. Hidden while the mark is being pulled. */}
      {speech && bubble !== null && !dragging ? (
        <span
          key={taps}
          role="status"
          className={cn(
            'cat-bubble anim-speech-cloud pointer-events-none absolute right-0 top-0 z-10 rounded-[1.7rem] px-3.5 py-2 text-center font-bold tracking-tight text-accent-soft',
            plain ? 'whitespace-nowrap text-[13px]' : 'max-w-[min(50vw,178px)] whitespace-normal',
          )}
          style={{ animationDuration: `${bubble.hold}ms` }}
        >
          <span className="block text-[13px] leading-snug text-balance">{bubble.line.text}</span>
        </span>
      ) : null}
    </span>
  );
}
