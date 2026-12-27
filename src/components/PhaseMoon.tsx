import React, { useEffect, useRef } from "react";

/** How much of each moon is lit, as in scripts/make_phases.mjs, which made the pictures. */
const PHASES = { crescent: 0.2, half: 0.5, gibbous: 0.86 };
export type Phase = keyof typeof PHASES;

const FACE = "/images/moon-near.webp";
const LEAN = (-24 * Math.PI) / 180;
const EARTHSHINE = [0.008, 0.012, 0.02];
const TINT = [0.76, 0.795, 0.85];
/** Seconds to wax and to wane, and how long a tapped one stays full. */
const WAX = 1.1;
const WANE = 1.5;
const STAY = 2.5;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Draws the moon as the sun stands at an angle to it: 0 lights all of it. */
async function painter(canvas: HTMLCanvasElement) {
  const picture = new Image();
  picture.src = FACE;
  await picture.decode();
  const size = Math.min(256, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio)));
  canvas.width = canvas.height = size;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) return null;
  // The disc fills 0.965 of its picture
  const cut = (picture.naturalWidth * 0.035) / 2;
  const side = picture.naturalWidth - 2 * cut;
  pen.drawImage(picture, cut, cut, side, side, 0, 0, size, size);
  const image = pen.getImageData(0, 0, size, size);
  const rock = Float32Array.from(image.data, (value) => Math.pow(value / 255, 1.7));
  const relief = new Float32Array(size * size);
  const step = Math.max(1, Math.round(size / 128));
  for (let i = step; i < relief.length - step; i++)
    relief[i] = ((image.data[(i + step) * 4 + 1] - image.data[(i - step) * 4 + 1]) / 255) * 0.35;

  return (angle: number, gain: number) => {
    const sx = Math.sin(angle) * Math.cos(LEAN);
    const sy = Math.sin(angle) * Math.sin(LEAN);
    const sz = Math.cos(angle);
    for (let j = 0, n = 0; j < size; j++) {
      const y = ((j + 0.5) / size) * 2 - 1;
      for (let i = 0; i < size; i++, n++) {
        const x = ((i + 0.5) / size) * 2 - 1;
        const r2 = (x * x + y * y) * 1.03;
        const at = n * 4;
        image.data[at + 3] = 255;
        if (r2 >= 1) {
          image.data[at] = image.data[at + 1] = image.data[at + 2] = 0;
          continue;
        }
        const height = Math.sqrt(1 - r2);
        const facing = x * sx + y * sy + height * sz - relief[n];
        const day =
          facing <= -0.03
            ? 0
            : smooth(-0.03, 0.2, facing) * (0.56 + 0.44 * Math.sqrt(Math.max(0, facing))) * gain;
        const edge = Math.min(1, (1 - r2) * 33);
        for (let c = 0; c < 3; c++)
          image.data[at + c] = 255 * rock[at + c] * (day * TINT[c] + EARTHSHINE[c] * height) * edge;
      }
    }
    pen.putImageData(image, 0, 0);
  };
}

/** The moon beside a part of Experience. Under the pointer, or after a tap, it waxes to full. */
export function PhaseMoon({ phase, className }: { phase: Phase; className: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    if (!box || !canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rest = Math.acos(2 * PHASES[phase] - 1);
    let paint: Awaited<ReturnType<typeof painter>> | undefined;
    let loading = false;
    let full = 0;
    let wanted = false;
    let frame = 0;
    let last = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      full = Math.min(1, Math.max(0, full + (wanted ? dt / WAX : -dt / WANE)));
      const eased = smooth(0, 1, full);
      paint?.(rest * (1 - eased), 1 + 0.25 * eased);
      canvas.style.visibility = full > 0 ? "visible" : "hidden";
      // At rest nothing is drawn any more
      frame = full === (wanted ? 1 : 0) ? 0 : requestAnimationFrame(draw);
    };
    const turn = async (on: boolean) => {
      clearTimeout(timer);
      wanted = on;
      if (!paint) {
        if (loading || !on) return;
        loading = true;
        paint = await painter(canvas).catch(() => null);
        loading = false;
        if (!paint) return;
      }
      if (!frame && box.isConnected) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    };
    const onEnter = (event: PointerEvent) => event.pointerType === "mouse" && turn(true);
    const onLeave = (event: PointerEvent) => event.pointerType === "mouse" && turn(false);
    const onUp = (event: PointerEvent) => {
      if (event.pointerType === "mouse") return;
      turn(true);
      timer = setTimeout(() => turn(false), (WAX + STAY) * 1000);
    };
    box.addEventListener("pointerenter", onEnter);
    box.addEventListener("pointerleave", onLeave);
    box.addEventListener("pointerup", onUp);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      box.removeEventListener("pointerenter", onEnter);
      box.removeEventListener("pointerleave", onLeave);
      box.removeEventListener("pointerup", onUp);
    };
  }, [phase]);

  return (
    <div ref={boxRef} className={`relative rounded-full mix-blend-screen ${className}`}>
      <img
        src={`/images/phase-${phase}.webp`}
        alt=""
        width={256}
        height={256}
        loading="lazy"
        className="w-full h-auto rounded-full"
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="invisible absolute inset-0 w-full h-full rounded-full"
      />
    </div>
  );
}
