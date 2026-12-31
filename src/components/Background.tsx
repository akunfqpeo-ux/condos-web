import { useEffect, useRef, useState } from 'react';

type Rgb = readonly [number, number, number];

const TAU = Math.PI * 2;

const DARK_PALETTE: readonly Rgb[] = [
  [229, 138, 150],
  [122, 92, 255],
  [86, 176, 214],
];

const LIGHT_PALETTE: readonly Rgb[] = [
  [210, 105, 122],
  [122, 92, 255],
  [86, 160, 214],
];

interface BlobSeed {
  cx: number;
  cy: number;
  radius: number;
  alpha: number;
  speedX: number;
  speedY: number;
  phase: number;
  color: number;
}

const BLOBS: readonly BlobSeed[] = [
  { cx: 0.18, cy: 0.1, radius: 0.62, alpha: 0.42, speedX: 0.021, speedY: 0.017, phase: 0, color: 0 },
  { cx: 0.84, cy: 0.2, radius: 0.55, alpha: 0.34, speedX: 0.017, speedY: 0.023, phase: 1.9, color: 1 },
  { cx: 0.5, cy: 0.82, radius: 0.78, alpha: 0.22, speedX: 0.013, speedY: 0.015, phase: 3.4, color: 0 },
  { cx: 0.08, cy: 0.62, radius: 0.46, alpha: 0.16, speedX: 0.025, speedY: 0.019, phase: 4.7, color: 2 },
];

function motionOff(): boolean {
  if (document.documentElement.dataset.reduceMotion === 'true') return true;
  if (typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** A soft radial sprite, drawn offscreen once and then only blitted. */
function makeGlow([red, green, blue]: Rgb): HTMLCanvasElement {
  const size = 256;
  const sprite = document.createElement('canvas');
  sprite.width = size;
  sprite.height = size;
  const ctx = sprite.getContext('2d');
  if (!ctx) return sprite;

  const half = size / 2;
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, `rgba(${red},${green},${blue},1)`);
  gradient.addColorStop(0.32, `rgba(${red},${green},${blue},0.46)`);
  gradient.addColorStop(0.62, `rgba(${red},${green},${blue},0.14)`);
  gradient.addColorStop(1, `rgba(${red},${green},${blue},0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return sprite;
}

/**
 * Animated backdrop: four soft light blobs painted on a single canvas.
 *
 * The old version played two <video> copies (one of them blurred at 44px),
 * which is the single most expensive thing a phone can be asked to paint and
 * dragged the whole page under 30 fps. A canvas with four pre-rendered sprites
 * is a few hundred microseconds per frame, so the rest of the UI stays at the
 * display refresh rate.
 *
 * Motion is driven by the audio-clock style timestamp from requestAnimationFrame
 * (not by a frame counter), so the drift speed is identical at 60, 90 or 120 Hz.
 */
export function Background() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [still, setStill] = useState<boolean>(() => motionOff());

  useEffect(() => {
    const query =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const onChange = () => setStill(motionOff());
    query?.addEventListener('change', onChange);
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-reduce-motion'],
    });
    return () => {
      query?.removeEventListener('change', onChange);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const element = canvasRef.current;
    if (!element) return;
    const context = element.getContext('2d', { alpha: true });
    if (!context) return;
    const canvas: HTMLCanvasElement = element;
    const ctx: CanvasRenderingContext2D = context;

    const palette = document.documentElement.classList.contains('light')
      ? LIGHT_PALETTE
      : DARK_PALETTE;
    const sprites = palette.map(makeGlow);

    let width = 0;
    let height = 0;
    let frameId = 0;
    let resizeId = 0;

    function layout() {
      const nextWidth = Math.max(1, window.innerWidth);
      const nextHeight = Math.max(1, window.innerHeight);
      /* Two device pixels are indistinguishable from one and a half on these
         soft gradients, and painting 2x costs four times the pixels. */
      /* The four blobs are giant radial gradients: nothing in them is sharper
         than a few pixels, so the canvas is filled at a fraction of the
         display resolution and stretched by CSS. That removes ~3/4 of the
         pixels the CPU has to touch every frame, and nobody can tell. */
      const cap = nextWidth < 700 ? 1.25 : 1.5;
      const quality = nextWidth < 700 ? 0.5 : 0.7;
      const dpr = Math.min(window.devicePixelRatio || 1, cap) * quality;
      width = nextWidth;
      height = nextHeight;
      canvas.width = Math.round(nextWidth * dpr);
      canvas.height = Math.round(nextHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw(seconds: number) {
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';
      const longest = Math.max(width, height);

      for (const blob of BLOBS) {
        const sprite = sprites[blob.color];
        if (!sprite) continue;
        const cx = (blob.cx + Math.sin(seconds * blob.speedX * TAU + blob.phase) * 0.06) * width;
        const cy = (blob.cy + Math.cos(seconds * blob.speedY * TAU + blob.phase) * 0.05) * height;
        const size = blob.radius * longest;
        ctx.globalAlpha = blob.alpha;
        ctx.drawImage(sprite, cx - size / 2, cy - size / 2, size, size);
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    function frame(now: number) {
      frameId = window.requestAnimationFrame(frame);
      /* No frame-rate cap: the browser already paces rAF to the display, and
         the old 33 ms throttle is exactly what pinned this to ~30 fps. */
      draw(now / 1000);
    }

    layout();
    draw(0);

    if (!still && document.visibilityState !== 'hidden') frameId = window.requestAnimationFrame(frame);

    function onResize() {
      window.clearTimeout(resizeId);
      resizeId = window.setTimeout(() => {
        layout();
        draw(performance.now() / 1000);
      }, 120);
    }

    function onVisibility() {
      if (document.visibilityState === 'hidden') {
        window.cancelAnimationFrame(frameId);
        frameId = 0;
      } else if (!still && frameId === 0) {
        frameId = window.requestAnimationFrame(frame);
      }
    }

    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(resizeId);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [still]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="ambient anim-drift absolute inset-0" />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div className="bg-grid absolute inset-0" />
      <div className="backdrop-vignette absolute inset-0" />
      <div className="grain absolute inset-0" />
    </div>
  );
}
