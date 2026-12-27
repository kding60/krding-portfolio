// Takes the still pictures that stand in for the hero's lake until it is drawn
// (public/images/lake-*.webp): the same scene without anything that moves or whose place
// depends on the window. Run it again when the landscape changes. Needs a running site
// (CAPTURE_URL) and cwebp (brew install webp).
import puppeteer from "puppeteer-core";
import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";

const STILLS = [
  { name: "lake-wide", width: 1760, height: 800 },
  // Stretched to any upright window: there the valley's width follows the window's
  { name: "lake-tall", width: 600, height: 1000 },
];
const url = process.env.CAPTURE_URL || "http://localhost:3030";
const outDir = path.resolve(import.meta.dirname, "../public/images");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lake-"));

const browser = await puppeteer.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});
try {
  for (const { name, width, height } of STILLS) {
    const page = await browser.newPage();
    await page.setViewport({ width, height, deviceScaleFactor: 1 });
    await page.evaluateOnNewDocument(() => {
      const gl = WebGLRenderingContext.prototype;
      const { shaderSource, getUniformLocation, uniform4f, uniform4fv, uniform1f, drawArrays } = gl;
      const names = new Map();
      // Grain would only make the file larger
      gl.shaderSource = function (shader, source) {
        const plain = source.replace("- 0.5) * 0.014", "- 0.5) * 0.0");
        if (source.includes("farScene") && plain === source) throw new Error("No grain found");
        shaderSource.call(this, shader, plain);
      };
      gl.getUniformLocation = function (program, uniform) {
        const at = getUniformLocation.call(this, program, uniform);
        names.set(at, uniform);
        return at;
      };
      gl.uniform4f = function (at, x, y, z, w) {
        // The moon keeps its place, since the slopes are lit from there
        const hidden = ["moon", "pagoda", "pavilion", "headlineBox", "stray"].includes(names.get(at));
        uniform4f.call(this, at, x, y, hidden ? 0 : z, w);
      };
      gl.uniform4fv = function (at, values) {
        uniform4fv.call(this, at, new Float32Array(values.length));
      };
      // The water as it lies when the lake begins to move
      gl.uniform1f = function (at, value) {
        uniform1f.call(this, at, names.get(at) === "time" ? 0 : value);
      };
      gl.drawArrays = function (...args) {
        // The distant lanterns move too: they are the only points
        if (args[0] === this.POINTS) return;
        drawArrays.apply(this, args);
        if (this.canvas.closest("#top")) window.still = this.canvas.toDataURL("image/png");
      };
    });
    await page.goto(url, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => window.still);
    await new Promise((r) => setTimeout(r, 500));
    const png = path.join(tmp, `${name}.png`);
    const still = await page.evaluate(() => window.still);
    fs.writeFileSync(png, Buffer.from(still.split(",")[1], "base64"));
    const webp = path.join(outDir, `${name}.webp`);
    execFileSync("cwebp", ["-quiet", "-q", "88", "-m", "6", "-sharp_yuv", png, "-o", webp]);
    console.log(name, fs.statSync(webp).size, "bytes");
    await page.close();
  }
} finally {
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
