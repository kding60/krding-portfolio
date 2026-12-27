// Makes the moons beside Experience (public/images/phase-*.webp) from the moon that visitors
// meet up close: each is lit from the side, as a waxing moon is. They lie on black, since the
// page adds their light to the night (mix-blend-screen). Needs cwebp and dwebp
// (brew install webp).
import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";

/** How much of the face is lit, from 0 to 1. */
const PHASES = { crescent: 0.2, half: 0.5, gibbous: 0.86 };
const SIZE = 256;
const LEAN = (-24 * Math.PI) / 180; // the light comes from the right and a little above
// Barely there, and gone at the rim: a whole disc with a part filled in reads as a meter
const EARTHSHINE = [0.008, 0.012, 0.02];
// Held back, so that the names beside the moons are read first
const TINT = [0.76, 0.795, 0.85];

const images = path.resolve(import.meta.dirname, "../public/images");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "phases-"));

try {
  const faceFile = path.join(tmp, "face.ppm");
  execFileSync("dwebp", ["-quiet", path.join(images, "moon-near.webp"), "-ppm", "-o", faceFile]);
  const file = fs.readFileSync(faceFile);
  const [head, wide] = /^P6\s+(\d+)\s+\d+\s+255\s/.exec(file.toString("latin1", 0, 40));
  const width = Number(wide);
  const face = file.subarray(head.length);
  const at = (x, y, c) => face[(y * width + x) * 3 + c] / 255;
  const sample = (x, y, c) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
    return (at(i, j, c) * (1 - u) + at(i + 1, j, c) * u) * (1 - v)
      + (at(i, j + 1, c) * (1 - u) + at(i + 1, j + 1, c) * u) * v;
  };
  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  for (const [name, lit] of Object.entries(PHASES)) {
    // The sun's direction: straight ahead at full moon, behind the moon at new moon
    const angle = Math.acos(2 * lit - 1);
    const sun = [Math.sin(angle) * Math.cos(LEAN), Math.sin(angle) * Math.sin(LEAN), Math.cos(angle)];
    const pixels = Buffer.alloc(SIZE * SIZE * 3);
    for (let j = 0; j < SIZE; j++) {
      for (let i = 0; i < SIZE; i++) {
        const x = ((i + 0.5) / SIZE) * 2 - 1, y = ((j + 0.5) / SIZE) * 2 - 1;
        const r = Math.hypot(x, y) * 1.015;
        if (r >= 1) continue;
        const height = Math.sqrt(1 - r * r);
        const px = (x * 0.965 * 0.5 + 0.5) * width - 0.5, py = (y * 0.965 * 0.5 + 0.5) * width - 0.5;
        // Craters and seas roughen the line between day and night
        const relief = sample(px + 2, py, 1) - sample(px - 2, py, 1);
        const facing = x * sun[0] + y * sun[1] + height * sun[2] - relief * 0.35;
        // Moondust stays bright almost to the edge, unlike a plain ball
        const day = smooth(-0.03, 0.2, facing) * (0.56 + 0.44 * Math.sqrt(Math.max(0, facing)));
        const edge = smooth(1, 0.985, r);
        for (let c = 0; c < 3; c++) {
          const rock = Math.pow(sample(px, py, c), 1.7);
          const light = rock * (day * TINT[c] + EARTHSHINE[c] * height) * edge;
          pixels[(j * SIZE + i) * 3 + c] = Math.round(255 * Math.min(1, light));
        }
      }
    }
    const ppm = path.join(tmp, `${name}.ppm`);
    fs.writeFileSync(ppm, Buffer.concat([Buffer.from(`P6\n${SIZE} ${SIZE}\n255\n`), pixels]));
    const webp = path.join(images, `phase-${name}.webp`);
    execFileSync("cwebp", ["-quiet", "-q", "80", "-m", "6", "-sharp_yuv", ppm, "-o", webp]);
    console.log(name, fs.statSync(webp).size, "bytes");
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
