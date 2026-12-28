// Takes the link preview (src/app/opengraph-image.jpg): the hero as it is, without the
// navigation, always at the same moment. Run it again when the hero changes, and look at the
// picture before it goes out. Needs a running site (CAPTURE_URL).
// Usage: node scripts/capture_preview.mjs [output.jpg]
import puppeteer from "puppeteer-core";
import fs from "fs";
import path from "path";

const WIDTH = 1200;
const HEIGHT = 630;
/**
 * Seconds into the scene: the large lantern at the right edge is well in view,
 * and no lantern hides a tower or is fading.
 */
const MOMENT = 100;

const url = process.env.CAPTURE_URL || "http://localhost:3030";
const target = path.resolve(
  process.argv[2] || path.join(import.meta.dirname, "../src/app/opengraph-image.jpg")
);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});
try {
  const page = await browser.newPage();
  await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 2 });
  // The page's clock stands still until it is moved on from here, so every picture shows the
  // same moment, however fast the computer draws
  await page.evaluateOnNewDocument(() => {
    let clock = 0;
    let count = 0;
    let waiting = new Map();
    window.requestAnimationFrame = (draw) => {
      waiting.set(++count, draw);
      return count;
    };
    window.cancelAnimationFrame = (id) => waiting.delete(id);
    window.step = (ms) => {
      clock += ms;
      const now = waiting;
      waiting = new Map();
      now.forEach((draw) => draw(clock));
    };
    // How far the hero's lake has come, as its shader is told
    const gl = WebGLRenderingContext.prototype;
    const { getUniformLocation, uniform1f } = gl;
    const times = new Set();
    gl.getUniformLocation = function (program, name) {
      const at = getUniformLocation.call(this, program, name);
      if (at && name === "time") times.add(at);
      return at;
    };
    gl.uniform1f = function (at, value) {
      if (times.has(at) && this.canvas.closest("#top")) window.lakeTime = value;
      uniform1f.call(this, at, value);
    };
  });
  await page.goto(url, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  // nextjs-portal is the badge of the dev server
  await page.addStyleTag({
    content: "header, nav, nextjs-portal { visibility: hidden !important }",
  });

  // The shader compiles, and the pictures of the moon and the lanterns load
  const deadline = Date.now() + 30000;
  while (!(await page.evaluate(() => (window.step(0.01), window.lakeTime !== undefined)))) {
    if (Date.now() > deadline) throw new Error("The lake was not drawn");
    await wait(30);
  }
  await wait(1500);

  for (let there = false; !there; ) {
    if (Date.now() > deadline + 30000) throw new Error("The lake stands still");
    there = await page.evaluate((moment) => {
      for (let i = 0; i < 40 && window.lakeTime < moment; i++) window.step(1000 / 12);
      // Waits until the graphics chip has caught up
      document.querySelectorAll("canvas").forEach((canvas) => {
        const gl = canvas.getContext("webgl");
        gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      });
      return window.lakeTime >= moment;
    }, MOMENT);
  }
  await wait(150);
  const large = await page.screenshot({ encoding: "base64" });

  // Drawn at twice the size and scaled down, the name and the small lanterns are smoother
  const small = await browser.newPage();
  const jpeg = await small.evaluate(
    async (png, width, height) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const c = canvas.getContext("2d");
      c.imageSmoothingQuality = "high";
      c.drawImage(image, 0, 0, width, height);
      return canvas.toDataURL("image/jpeg", 0.88);
    },
    large,
    WIDTH,
    HEIGHT
  );
  fs.writeFileSync(target, Buffer.from(jpeg.split(",")[1], "base64"));
  console.log(target, fs.statSync(target).size, "bytes");
} finally {
  await browser.close();
}
