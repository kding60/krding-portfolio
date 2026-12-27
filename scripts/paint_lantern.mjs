// Paints the paper of the sky lanterns (public/images/lantern-paper.webp): mulberry paper
// with plum branches in ink and red, drawn in a browser canvas. White lets all the light of
// the flame through. Needs cwebp (brew install webp).
// Usage: node scripts/paint_lantern.mjs
import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import puppeteer from "puppeteer-core";

function paintPaper(W, H) {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  let s = 11;
  const R = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const P = W / 6,
    U = W / 2048;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, W, H);
  const wrap = (f) => {
    for (const o of [-W, 0, W]) {
      g.save();
      g.translate(o, 0);
      f();
      g.restore();
    }
  };
  // The paper itself: cloudy pulp and long mulberry fibres
  for (let i = 0; i < 900; i++) {
    const x = R() * W,
      y = R() * H,
      r = (20 + 90 * R()) * U,
      a = 0.035 * R();
    wrap(() => {
      const q = g.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, `rgba(150,90,50,${a})`);
      q.addColorStop(1, "rgba(150,90,50,0)");
      g.fillStyle = q;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    });
  }
  for (let i = 0; i < 260; i++) {
    const x = R() * W,
      y = R() * H,
      a = R() * 6.3,
      l = (30 + 90 * R()) * U,
      b = (R() - 0.5) * 50 * U;
    wrap(() => {
      g.strokeStyle = `rgba(120,60,30,${0.05 + 0.1 * R()})`;
      g.lineWidth = (1 + 1.6 * R()) * U;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(
        x + (Math.cos(a) * l) / 2 + b,
        y + (Math.sin(a) * l) / 2 - b,
        x + Math.cos(a) * l,
        y + Math.sin(a) * l
      );
      g.stroke();
    });
  }
  g.globalCompositeOperation = "multiply";
  // A brush pressed and lifted along a smooth line
  const curve = (p) => {
    const o = [];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[Math.max(0, i - 1)],
        b = p[i],
        c = p[i + 1],
        d = p[Math.min(p.length - 1, i + 2)];
      for (let k = 0; k < 24; k++) {
        const t = k / 24,
          t2 = t * t,
          t3 = t2 * t;
        o.push(
          [0, 1].map(
            (j) =>
              0.5 *
              (2 * b[j] +
                (c[j] - a[j]) * t +
                (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 +
                (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)
          )
        );
      }
    }
    o.push(p[p.length - 1]);
    return o;
  };
  const brush = (pts, w0, w1, a) => {
    const p = curve(pts),
      n = p.length,
      l = [],
      r = [];
    const f1 = R() * 9,
      f2 = R() * 9;
    p.forEach(([x, y], i) => {
      const q = p[Math.min(n - 1, i + 1)],
        o = p[Math.max(0, i - 1)],
        dx = q[0] - o[0],
        dy = q[1] - o[1],
        m = Math.hypot(dx, dy) || 1,
        u = i / n;
      const w = ((w0 + (w1 - w0) * Math.pow(u, 0.8)) / 2) * Math.min(1, 0.25 + u * 9),
        k1 = 1 + 0.22 * Math.sin(u * 17 + f1) + 0.12 * Math.sin(u * 43 + f2),
        k2 = 1 + 0.22 * Math.sin(u * 19 + f2) + 0.12 * Math.sin(u * 37 + f1);
      l.push([x - (dy / m) * w * k1, y + (dx / m) * w * k1]);
      r.push([x + (dy / m) * w * k2, y - (dx / m) * w * k2]);
    });
    r.reverse();
    wrap(() => {
      g.fillStyle = `rgba(112,48,28,${a})`;
      g.beginPath();
      l.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
      r.forEach((q) => g.lineTo(...q));
      g.closePath();
      g.fill();
    });
  };
  const blossom = (x, y, r, tilt, open = 1) => {
    const t = R() * 6.3;
    wrap(() => {
      g.save();
      g.translate(x, y);
      g.rotate(tilt);
      g.scale(1, 0.62 + 0.38 * open);
      g.rotate(t);
      // Petals are thick paint: they cover the branch behind them
      g.globalCompositeOperation = "source-over";
      for (let i = 0; i < 5; i++) {
        g.save();
        g.rotate(i * Math.PI * 0.4 + (i % 2) * 0.08);
        const q = g.createRadialGradient(r * 0.35, 0, r * 0.05, r * 0.62, 0, r * 0.56);
        q.addColorStop(0, "rgb(252,176,146)");
        q.addColorStop(0.62, "rgb(232,98,74)");
        q.addColorStop(1, "rgb(190,40,34)");
        g.fillStyle = q;
        g.beginPath();
        g.moveTo(r * 0.05, 0);
        g.bezierCurveTo(r * 0.25, -r * 0.62, r * 1.02, -r * 0.62, r * 1.04, -r * 0.06);
        g.bezierCurveTo(r * 1.06, r * 0.6, r * 0.25, r * 0.6, r * 0.05, 0);
        g.fill();
        g.restore();
      }
      g.strokeStyle = "rgba(80,10,8,.75)";
      g.fillStyle = "rgba(80,10,8,.85)";
      g.lineWidth = r * 0.045;
      for (let i = 0; i < 9; i++) {
        const q = i * 0.7 + 0.2,
          k = r * (0.3 + (0.14 * (i % 3)) / 2);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(q) * k, Math.sin(q) * k);
        g.stroke();
        g.beginPath();
        g.arc(Math.cos(q) * k, Math.sin(q) * k, r * 0.055, 0, 7);
        g.fill();
      }
      g.restore();
    });
  };
  const bud = (x, y, r) =>
    wrap(() => {
      g.fillStyle = "rgba(200,40,32,.85)";
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
      g.fillStyle = "rgba(60,20,12,.7)";
      g.beginPath();
      g.arc(x, y + r * 0.8, r * 0.45, 0, 7);
      g.fill();
    });

  // Six framed panels, each painted in reds that run out towards the flame
  const Y = (v) => ((0.94 - v) / 1.86) * H; // height on the lantern -> row
  const top = Y(0.61), foot = Y(-0.61);
  // Flat panels are seen by angle: v from -1 to 1 across one of them
  const X = (n, v) => (n + 0.5 + Math.atan(v * Math.tan(Math.PI / 6)) / (Math.PI / 3)) * P;
  const line = (pts, w, a, rgb = "150,34,24") => {
    g.strokeStyle = `rgba(${rgb},${a})`;
    g.lineWidth = w * U;
    g.lineCap = g.lineJoin = "round";
    g.beginPath();
    pts.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
    g.stroke();
  };
  // A curl of cloud: a spiral that opens into a long tail
  const curl = (x, y, r, dir, tail, w, a) => {
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, q = t * 9.5, k = r * (0.12 + 0.88 * t);
      pts.push([x + dir * Math.cos(q) * k, y + Math.sin(q) * k * 0.8]);
    }
    const [ex, ey] = pts[60];
    for (let i = 1; i <= 20; i++) {
      const t = i / 20;
      pts.push([ex + dir * tail * t * 0.8, ey + Math.sin(t * 5) * r * 0.5 - r * 0.4 * t]);
    }
    line(pts, w, a);
  };
  for (let n = 0; n < 6; n++) {
    const L = X(n, -0.86), Q = X(n, 0.86), w = Q - L, h = foot - top, flip = n % 2 ? -1 : 1;
    const mid = (L + Q) / 2, at = (a, b) => [mid + flip * a * w, top + b * h];
    g.save();
    g.beginPath();
    g.roundRect(L, top, w, h, 16 * U);
    g.clip();
    // The wash: dense above, torn like wet ink where it ends
    const q = g.createLinearGradient(0, top, 0, top + h * 0.62);
    q.addColorStop(0, "rgba(214,66,44,.42)");
    q.addColorStop(0.55, "rgba(224,84,52,.26)");
    q.addColorStop(1, "rgba(230,110,70,0)");
    g.fillStyle = q;
    g.fillRect(L, top, w, h);
    for (let i = 0; i < 26; i++) {
      const [x, y] = at(R() - 0.5, 0.50 * Math.pow(R(), 0.8)), r = (26 + 60 * R()) * U;
      const k = g.createRadialGradient(x, y, r * 0.2, x, y, r);
      k.addColorStop(0, `rgba(205,48,34,${0.10 + 0.16 * R()})`);
      k.addColorStop(1, "rgba(205,48,34,0)");
      g.fillStyle = k;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (let i = 0; i < 3; i++)
      curl(...at((R() - 0.5) * 0.8, 0.05 + 0.44 * R()), (16 + 20 * R()) * U, R() < 0.5 ? 1 : -1, 90 * U, 3.4, 0.55);
    // Below only a breath of cloud, so the flame has bare paper
    for (let i = 0; i < 3; i++)
      curl(...at((R() - 0.5) * 0.8, 0.60 + 0.34 * R()), (20 + 18 * R()) * U, R() < 0.5 ? 1 : -1, 110 * U, 2.6, 0.16);
    // Three pictures, each twice and mirrored: a branch hanging in, one reaching up from the
    // side, and the full moon behind a twig that loses its petals
    const bend = (R() - 0.5) * 0.12, kind = n % 3;
    const branches = [
      [
        [20, 4, [-0.56, 0.02], [-0.24, 0.10 + bend], [0.02, 0.24], [0.10 + bend, 0.40], [0.30, 0.52]],
        [11, 3, [-0.14, 0.14], [0.16, 0.10], [0.40, 0.17 + bend]],
        [9, 3, [0.02, 0.24], [-0.20, 0.34], [-0.30, 0.46 + bend]],
      ],
      [
        [22, 4, [-0.56, 0.66], [-0.30, 0.52], [-0.16, 0.36 + bend], [0.12, 0.24], [0.20, 0.06]],
        [11, 3, [-0.16, 0.36 + bend], [-0.28, 0.22], [-0.22, 0.09]],
        [10, 3, [0.00, 0.29], [0.24, 0.32], [0.40, 0.24 + bend]],
      ],
      [
        [18, 3, [0.56, 0.30], [0.28, 0.25], [0.04, 0.31 + bend], [-0.26, 0.26]],
        [9, 3, [0.28, 0.25], [0.14, 0.14], [0.18, 0.05]],
      ],
    ][kind];
    const blossoms = [
      [[0.00, 0.23, 68, 0.2, 1], [0.30, 0.12, 46, -0.3, 0.85], [-0.20, 0.42, 52, 0.3, 0.85]],
      [[-0.14, 0.37, 66, 0.1, 1], [0.17, 0.20, 54, -0.4, 0.85], [-0.24, 0.14, 42, 0.5, 0.75]],
      [[0.22, 0.28, 62, 0.3, 1], [-0.12, 0.33, 46, -0.2, 0.8]],
    ][kind];
    const buds = [
      [[0.31, 0.53], [-0.31, 0.48], [0.40, 0.17]],
      [[0.21, 0.05], [0.41, 0.24], [-0.21, 0.08]],
      [[-0.28, 0.26], [0.19, 0.04]],
    ][kind];
    if (kind === 2) {
      // Bare paper, which the flame lights up
      const [x, y] = at(-0.08, 0.17);
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "rgba(255,236,206,.92)";
      g.beginPath();
      g.arc(x, y, 62 * U, 0, 7);
      g.fill();
      g.globalCompositeOperation = "multiply";
    }
    branches.forEach(([a, b, ...p]) => brush(p.map((q) => at(...q)), a * 1.15 * U, b * 1.3 * U, 0.85));
    blossoms.forEach(([a, b, r, t, o]) => blossom(...at(a, b), r * U, t, o));
    buds.forEach((q) => bud(...at(...q), 11 * U));
    if (kind === 2)
      for (const [a, b, t] of [[-0.20, 0.42, 0.4], [0.10, 0.50, 1.9], [-0.05, 0.62, 2.8], [0.27, 0.45, 1.2]]) {
        const [x, y] = at(a, b);
        g.save();
        g.translate(x, y);
        g.rotate(t);
        g.fillStyle = "rgba(214,66,50,.85)";
        g.beginPath();
        g.moveTo(-15 * U, 0);
        g.bezierCurveTo(-6 * U, -13 * U, 14 * U, -11 * U, 13 * U, -2 * U);
        g.bezierCurveTo(14 * U, 8 * U, -4 * U, 11 * U, -15 * U, 0);
        g.fill();
        g.restore();
      }
    g.restore();
    // The frame, and the folds of the hem
    g.strokeStyle = "rgba(120,48,28,.62)";
    g.lineWidth = 5 * U;
    g.beginPath();
    g.roundRect(L, top, w, h, 16 * U);
    g.stroke();
    const hem = [];
    for (let i = -20; i <= 20; i++) {
      // Straight on the slanting paper, which narrows on its way down
      const t = 1 - Math.abs(i / 20), wide = 0.62 + (0.42 - 0.62) * t;
      hem.push([X(n, ((i / 20) * 0.62) / wide), Y(-0.67 - 0.23 * t)]);
    }
    line(hem, 5, 0.55, "110,44,26");
  }
  return c;
}

const target = path.resolve(import.meta.dirname, "../public/images/lantern-paper.webp");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lantern-"));
const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
try {
  const page = await browser.newPage();
  const picture = await page.evaluate(`(${paintPaper})(2048, 1024).toDataURL("image/png")`);
  const png = path.join(tmp, "paper.png");
  fs.writeFileSync(png, Buffer.from(picture.split(",")[1], "base64"));
  execFileSync("cwebp", ["-quiet", "-q", "72", "-resize", "1024", "512", png, "-o", target]);
} finally {
  await browser.close();
  fs.rmSync(tmp, { recursive: true });
}
