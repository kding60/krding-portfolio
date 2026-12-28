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
      g.fillStyle = `rgba(58,20,12,${a})`;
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
        q.addColorStop(0, "rgb(246,128,98)");
        q.addColorStop(0.7, "rgb(226,78,58)");
        q.addColorStop(1, "rgb(178,34,28)");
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
  // A branch growing up from the lower left over two panels
  const spray = (x0, y0, k, parts) => {
    const A = ([a, b]) => [x0 + a * k * U, y0 - b * k * U];
    parts.b.forEach(([w0, w1, ...p]) => brush(p.map(A), w0 * k * U, w1 * k * U, 0.86));
    parts.f.forEach(([a, b, r, t, o]) => blossom(...A([a, b]), r * k * U, t, o));
    parts.d.forEach(([a, b, r]) => bud(...A([a, b]), r * k * U));
  };
  const one = {
    b: [
      [26, 17, [0, 0], [60, 70], [78, 150], [150, 226]],
      [17, 5, [150, 226], [196, 300], [190, 372], [250, 452], [262, 520]],
      [11, 3, [150, 226], [232, 240], [300, 300], [392, 318], [448, 360]],
      [10, 3, [78, 150], [20, 196], [-6, 262], [-50, 300]],
      [8, 2.5, [196, 300], [150, 352], [140, 420]],
      [7, 2.5, [300, 300], [330, 250], [384, 228]],
      [6, 2, [232, 430], [300, 452], [330, 500]],
    ],
    f: [
      [196, 306, 46, 0.2, 1],
      [318, 322, 42, -0.3, 0.9],
      [250, 454, 38, 0.1, 0.8],
      [-10, 262, 36, 0.5, 0.7],
      [86, 150, 34, 0, 0.45],
      [404, 330, 33, 0.9, 0.5],
    ],
    d: [
      [446, 366, 13],
      [-52, 306, 12],
      [140, 428, 13],
      [264, 528, 12],
      [388, 226, 12],
      [332, 506, 12],
      [232, 238, 10],
      [168, 352, 9],
    ],
  };
  // Another one hanging in from above
  const two = {
    b: [
      [24, 14, [0, 0], [84, -46], [126, -140], [222, -196]],
      [14, 3, [222, -196], [316, -226], [372, -316], [452, -338]],
      [10, 3, [126, -140], [112, -232], [156, -306], [140, -372]],
      [8, 2.5, [316, -226], [392, -184], [470, -190]],
      [7, 2.5, [156, -306], [214, -336], [236, -392]],
      [6, 2, [372, -316], [366, -376], [392, -416]],
    ],
    f: [
      [130, -148, 48, 0.1, 0.95],
      [318, -232, 46, -0.3, 0.85],
      [154, -304, 40, 0.3, 0.8],
      [448, -338, 36, 0.2, 0.55],
      [402, -184, 34, -0.5, 0.7],
    ],
    d: [
      [474, -190, 13],
      [236, -398, 12],
      [138, -380, 12],
      [394, -424, 12],
      [226, -190, 11],
      [70, -46, 11],
      [372, -318, 11],
    ],
  };
  // And one reaching in from the side
  const three = {
    b: [
      [22, 13, [0, 0], [-92, 26], [-168, -14], [-262, 16]],
      [12, 3, [-262, 16], [-338, 34], [-400, -14], [-470, -4]],
      [10, 3, [-92, 26], [-130, 96], [-206, 128], [-226, 186]],
      [8, 2.5, [-262, 16], [-300, -54], [-286, -112]],
      [8, 2.5, [-168, -14], [-150, -84], [-184, -146]],
    ],
    f: [
      [-168, -8, 48, 0.2, 1],
      [-318, 30, 44, -0.2, 0.9],
      [-204, 128, 38, 0.4, 0.8],
      [-294, -64, 34, 0.1, 0.65],
      [-154, -92, 36, -0.4, 0.75],
    ],
    d: [
      [-474, -4, 13],
      [-228, 192, 12],
      [-286, -118, 12],
      [-186, -152, 12],
      [-70, 24, 11],
      [-404, -12, 10],
    ],
  };
  // Each picture has two panels to itself, so a lantern shows one of them however it is turned.
  // They meet at the middle of the sheet, where it is joined on the lantern
  spray(P * 1.12, H * 0.8, 1.12, one);
  spray(P * 3.2, H * 0.14, 1.12, two);
  spray(P * 6.8, H * 0.4, 1.12, three);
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
