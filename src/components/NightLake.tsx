"use client";

import React, { useEffect, useRef } from "react";

const MAX_LANTERNS = 32;

const VERTEX = `
attribute vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }
`;

/**
 * farScene draws sky, mountains, mist and woods. The water asks it again for the
 * mirrored point, nudged by the ripples, and does the same for the headline.
 * Lanterns are drawn as columns of light there, which is cheaper and truer.
 * Units: one is the height of the section, y = 0 is the waterline.
 */
const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float shore;
uniform float time;
uniform vec4 lanterns[${MAX_LANTERNS}]; // x, y, half height, brightness
uniform sampler2D headline;
uniform sampler2D moonFace;
uniform vec4 headlineBox; // left, bottom, width, height
uniform vec3 moon; // x, y, radius; no moon at radius 0
uniform float span; // draws the valley closer together on a narrow screen
uniform vec4 pagoda; // x, foot, height, tiers; none at height 0
uniform vec4 pavilion;
uniform float ceiling; // how far the sky darkens into the page above

const vec3 GROUND = vec3(0.024, 0.039, 0.075);
// Tints everything but the lanterns and the name: a little less red, more blue
const vec3 NIGHT = vec3(0.77, 0.94, 1.24);

float hash1(float n) {
  n = fract(n * 0.1031);
  n *= n + 33.33;
  return fract(2.0 * n * n);
}
// Small factors on purpose: large ones round differently in neighbouring cells
// and cut hard edges into the water
float hash(vec2 p) {
  vec3 q = fract(p.xyx * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise1(float x) {
  float i = floor(x), f = fract(x);
  return mix(hash1(i), hash1(i + 1.0), f * f * (3.0 - 2.0 * f));
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  return 0.533 * noise(p) + 0.267 * noise(p * 2.03 + 17.1)
    + 0.133 * noise(p * 4.1 + 51.7) + 0.067 * noise(p * 8.3 + 9.4);
}
float ripple(vec2 p) {
  return 0.6 * noise(p) + 0.4 * noise(p * vec2(2.3, 2.1) + 31.7) - 0.5;
}

// The outline of a range: sharp crests, rounded hollows
float crest(float x) {
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < 5; i++) {
    float n = 1.0 - abs(2.0 * noise1(x) - 1.0);
    sum += amp * n;
    x = x * 2.13 + 7.3;
    amp *= 0.5;
  }
  return sum;
}

// The face of a mountain: spurs and gullies running down from its crest.
// q.x runs along the range, q.y down from the crest
float spurs(vec2 q) {
  q.x += 0.6 * noise(q * vec2(0.9, 0.8) + 5.3);
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < 4; i++) {
    float n = 1.0 - abs(2.0 * noise(q) - 1.0);
    sum += amp * n * n;
    q = q * vec2(2.1, 1.9) + vec2(q.y * 0.18 + 7.7, 3.1);
    amp *= 0.52;
  }
  return sum;
}
// How much moonlight a face catches, from 0 to 1. toward is the side the moon is on
float moonlit(vec2 q, float toward) {
  float here = spurs(q);
  float dx = spurs(q + vec2(0.07, 0.0)) - here;
  float dy = spurs(q + vec2(0.0, 0.07)) - here;
  float broad = noise(q * vec2(0.45, 0.30) + 21.0);
  // A face that falls towards the moon is lit
  float facing = smoothstep(-0.08, 0.22, dy * 0.7 - dx * toward);
  return min(facing * (0.55 + 0.7 * here) * (0.35 + 1.1 * broad), 1.0);
}

// The top of a wood, from 0 to 1: spires and round crowns of every height and
// width, leaning into each other in stands, over a ragged undergrowth
float treetops(float x) {
  float top = 0.20 + 0.16 * noise1(x * 1.3 + 9.0);
  float i = floor(x);
  for (int k = -1; k <= 1; k++) {
    float c = i + float(k);
    float a = hash1(c + 3.0), b = hash1(c + 57.0), e = hash1(c + 113.0);
    float d = min(abs(x - c - 0.5 - (b - 0.5) * 0.9) / (0.50 + 0.65 * e), 1.0);
    float spire = pow(1.0 - d, 1.35);
    float crown = 0.66 * sqrt(1.0 - d * d);
    top = max(top, (0.30 + 0.70 * a * a) * mix(spire, crown, step(0.52, fract(b * 7.0 + e))));
  }
  top *= 0.50 + 0.80 * noise1(x * 0.17 + 3.0);
  // Boughs break the outline
  return top + 0.13 * (noise1(x * 4.7) - 0.5) + 0.08 * (noise1(x * 10.3) - 0.5);
}

// The last light over the horizon: wide, low, and fading evenly into the night
float afterglow(vec2 p) {
  vec2 d = (p - vec2(0.08, 0.0)) * vec2(0.75, 2.25);
  return exp(-dot(d, d) * 1.6);
}

// A tiered tower seen from across the water. x is its solid outline, y the lamp
// light in it, z the moonlight on its roofs. Storeys get lower and narrower as
// they rise, and each has three visible faces that are lit differently.
vec3 tower(vec2 p, vec4 t, float girth, float soft) {
  if (t.z <= 0.0) return vec3(0.0);
  vec2 q = (p - t.xy) / t.z;
  float ax = abs(q.x), n = t.w;
  if (ax > girth * 1.2 || q.y < -0.45 || q.y > 1.4) return vec3(0.0);
  float px = soft / t.z * 1.25, pf = px * n;
  float y = q.y * (0.80 + 0.20 * q.y) * n;
  float i = clamp(floor(y), 0.0, n - 1.0), f = y - i;
  float top = step(n - 1.5, i);
  float eave = girth * (1.0 - 0.42 * i / n), wall = eave * 0.70;
  float crown = mix(girth * (1.0 - 0.42 * (i + 1.0) / n) * 0.70, 0.0, top);

  // Shallow roofs: thin at the tips, which lift only a little
  float u = clamp(ax / eave, 0.0, 1.0);
  float under = 0.67 + 0.09 * u * u * u * u;
  float slope = pow(clamp((ax - crown) / (eave - crown), 0.0, 1.0), 0.62);
  float over = mix(1.02 - 0.24 * slope, 1.42 - 0.64 * slope, top);
  float across = 1.0 - smoothstep(eave - px, eave + px, ax);
  float roof = smoothstep(under - pf, under + pf, f) * (1.0 - smoothstep(over - pf, over + pf, f)) * across;
  float body = (1.0 - smoothstep(wall - px, wall + px, ax)) * (1.0 - smoothstep(0.72, 0.72 + pf, f));
  float ledge = (1.0 - smoothstep(wall * 1.13 - px, wall * 1.13 + px, ax)) * (1.0 - smoothstep(0.07, 0.07 + pf, f));
  float mast = top * (1.0 - smoothstep(0.007, 0.007 + 2.0 * px, ax)) * step(1.2, f) * (1.0 - smoothstep(1.80, 1.95, f));
  float solid = max(max(roof, max(body, ledge)), mast * 0.8);

  // Lamps behind paper: no two rooms are equally bright, some are nearly out,
  // and a low building keeps every lamp burning
  float v = q.x / wall;
  float face = v < -0.44 ? 0.0 : v > 0.44 ? 2.0 : 1.0;
  float low = step(n, 2.5), front = face > 0.5 && face < 1.5 ? 1.0 : 0.0;
  float turned = mix(mix(face < 0.5 ? 0.55 : 0.38, 0.72, low), 1.0, front);
  float lamp = hash1(i * 5.0 + face * 11.0 + n * 3.0);
  lamp = turned * mix(0.14, 0.62 + 0.38 * lamp, max(max(front, low), smoothstep(0.26, 0.40, lamp)));
  lamp *= mix(mix(0.30, 1.0, hash1(i * 7.0 + n + 2.0)), 0.9, low);
  float local = face > 0.5 && face < 1.5 ? v / 0.44 : (abs(v) - 0.72) / 0.28;
  float blur = px / wall * 2.0;
  float pane = 1.0 - smoothstep(0.66 - blur, 0.84 + blur, abs(local));
  pane *= 0.62 + 0.38 * smoothstep(0.0, 0.10 + blur, abs(fract(local * 1.5 + 0.5) - 0.5) - 0.03);
  float glow = smoothstep(0.10 - pf, 0.20 + pf, f) * (1.0 - smoothstep(0.42 - pf, 0.58 + pf, f));
  float lit = body * pane * glow * lamp * (0.62 + 0.55 * f);
  // It spills onto the wall and the underside of the eaves, and is gone at the tips
  float spill = exp(-pow((f - 0.56) / 0.17, 2.0)) * (1.0 - smoothstep(0.25, 0.95, u));
  lit = max(lit, (0.20 + 0.08 * low) * spill * solid * step(f, 0.86));
  float moonlit = roof * exp(-pow((over - f) / (0.07 + pf), 2.0)) * (0.35 + 0.65 * smoothstep(-0.4, 0.8, q.x / eave));
  return vec3(solid, lit * step(0.0, q.y), moonlit);
}

// soft is the width of an outline: crisp in the air, wider in the water. spot is
// where the towers are looked up: small lit windows show every ripple, so in the
// water they are moved less than the hills
vec3 farScene(vec2 p, vec2 spot, float soft) {
  float tree = p.x * 150.0;
  p.x *= span;
  float light = afterglow(p);
  float y = max(p.y, 0.0);

  // Air: dark overhead, paler and cooler towards the water
  vec3 col = mix(vec3(0.036, 0.047, 0.066), vec3(0.130, 0.166, 0.216), exp(-y * 2.8));
  col += vec3(0.146, 0.176, 0.206) * light;
  float cloud = fbm(vec2(p.x * 1.1 + time * 0.004, p.y * 6.5 - p.x * 0.5));
  col *= 0.76 + 0.50 * smoothstep(0.25, 0.8, cloud);

  // Three ranges open around the valley; each nearer one is darker
  float side = p.x - 0.13;
  float open_ = smoothstep(0.05, 0.95, abs(side));
  float bank = fbm(vec2(p.x * 2.1 - time * 0.010, y * 13.0 + 4.0));
  float wisp = smoothstep(0.28, 0.70, bank);
  vec3 mist = vec3(0.122, 0.152, 0.193) + vec3(0.110, 0.128, 0.150) * light;

  float far = 0.035 + 0.11 * open_ + 0.125 * crest(p.x * 1.9 + 3.7);
  float mid = 0.135 * open_ * open_ - 0.012
    + 0.090 * crest(p.x * 2.3 + 11.2) * smoothstep(0.02, 0.55, abs(side));
  // Their faces take the moonlight; in the water this blurs away with depth
  float toward = clamp((moon.x * span - p.x) * 3.0, -1.0, 1.0);
  float detail = 1.0 - smoothstep(0.002, 0.012, soft);

  float inside = 1.0 - smoothstep(far - soft * 2.0, far + soft * 2.0, p.y);
  if (inside > 0.0 && p.y > mid - soft * 2.0) {
    vec3 rock = vec3(0.050, 0.064, 0.086);
    if (detail > 0.0) {
      float lit = moonlit(vec2(p.x / span * 12.0, (far - p.y) * 13.0), toward);
      rock = mix(rock, mix(vec3(0.030, 0.039, 0.055), vec3(0.165, 0.196, 0.232), lit), detail);
    }
    rock = mix(rock, mist, 0.22 + 0.30 * light);
    // The lower slopes sink into haze
    float haze = exp(-y * 15.0) * (0.75 + 0.60 * wisp) + 0.30 * smoothstep(0.02, 0.20, far - p.y);
    col = mix(col, mix(rock, mist, clamp(haze, 0.0, 0.95)), inside);
  }

  inside = 1.0 - smoothstep(mid - soft * 1.6, mid + soft * 1.6, p.y);
  if (inside > 0.0) {
    vec3 rock = vec3(0.036, 0.047, 0.065);
    if (detail > 0.0) {
      float lit = moonlit(vec2(p.x / span * 17.0 + 40.0, (mid - p.y) * 17.0), toward);
      rock = mix(rock, mix(vec3(0.019, 0.025, 0.037), vec3(0.122, 0.147, 0.176), lit), detail);
    }
    rock = mix(rock, mist, 0.10);
    col = mix(col, mix(rock, mist, clamp(exp(-y * 21.0) * (0.25 + 1.10 * wisp), 0.0, 0.92)), inside);
  }

  // Haze hangs in the hollow behind each tower, so its roofs stand out from the rock
  vec2 hollow = (spot - pagoda.xy - vec2(0.0, 0.45 * pagoda.z)) / max(pagoda.z, 0.001) * vec2(0.95, 1.25);
  float veil = exp(-dot(hollow, hollow)) * step(0.001, pagoda.z);
  hollow = (spot - pavilion.xy - vec2(0.0, 0.40 * pavilion.z)) / max(pavilion.z, 0.001) * vec2(0.50, 0.90);
  veil += exp(-dot(hollow, hollow)) * step(0.001, pavilion.z);
  col = mix(col, mist, 0.42 * min(veil, 1.0) * inside);

  // Towers among the trees, their feet hidden by the woods in front. In the water they keep more of their shape, and their lamps carry
  float blurred = max(soft - 1.05 / size.y, 0.0), shape = soft - 0.45 * blurred;
  vec3 built = max(tower(spot, pagoda, 0.235, shape), tower(spot, pavilion, 0.64, shape));
  built.y *= 0.85 + 0.65 * smoothstep(0.0, 0.008, blurred);
  vec3 timber = mix(vec3(0.017, 0.022, 0.033), mist, 0.08 + 0.40 * exp(-y * 26.0) * wisp);
  col = mix(col, timber + vec3(0.034, 0.042, 0.050) * built.z, built.x * 0.96);
  vec2 halo = (spot - pagoda.xy - vec2(0.0, 0.42 * pagoda.z)) / max(pagoda.z, 0.001) * vec2(2.3, 1.7);
  col += vec3(0.048, 0.021, 0.006) * exp(-dot(halo, halo)) * step(0.001, pagoda.z);
  halo = (spot - pavilion.xy - vec2(0.0, 0.45 * pavilion.z)) / max(pavilion.z, 0.001) * vec2(0.95, 1.05);
  col += vec3(0.048, 0.021, 0.006) * exp(-dot(halo, halo)) * step(0.001, pavilion.z);
  col += mix(vec3(1.25, 0.42, 0.075), vec3(1.55, 0.72, 0.20), built.y) * built.y;

  // Nothing on the near shore reaches higher than this
  if (p.y > 0.24) return col * NIGHT;

  // The near shore: two wooded points that leave the water open between them
  float wood = (0.003 + 0.017 * treetops(tree)) * (0.45 + 0.8 * noise1(p.x * 22.0) + 0.4 * abs(side));
  float grown = smoothstep(0.22, 0.5, abs(side));
  float ground = 0.105 * smoothstep(0.30, 1.05, abs(side)) - 0.012 + 0.026 * noise1(p.x * 7.0) * grown;
  float top = ground + wood * grown;
  // A wooded rise under the pagoda, falling away towards the open water
  float away = spot.x - pagoda.x;
  float knoll = pagoda.y + 0.006 - (away > 0.0 ? 0.62 : 0.10) * max(abs(away) - 0.018, 0.0);
  // Taller trees stand around it and break its outline
  float beside = (abs(away) - 0.026) / 0.013;
  if (pagoda.z > 0.0) {
    ground = max(ground, knoll);
    top = max(top, knoll + wood * (1.0 + 0.7 * exp(-beside * beside)));
  }
  // The pavilion stands on a level bank with trees before it
  float terrace = pavilion.y - 0.010 - 0.55 * max(abs(spot.x - pavilion.x) - 0.022, 0.0);
  if (pavilion.z > 0.0) {
    ground = max(ground, terrace);
    top = max(top, terrace + 1.1 * wood);
  }
  // Leaves let a little sky through, so no treetop has a hard edge
  float melt = soft * 1.3 + max(soft - 1.3 / size.y, 0.0) * 2.2;
  vec3 leaves = vec3(0.024, 0.032, 0.046);

  // A second row stands behind the first, paler with the air between them
  float behind = ground + 0.004 * grown + 0.021 * grown * treetops(tree * 0.83 + 41.0);
  inside = 1.0 - smoothstep(behind - melt, behind + melt, p.y);
  col = mix(col, mix(leaves, mist, 0.16 + 0.35 * exp(-y * 30.0) * wisp), inside * grown);

  inside = 1.0 - smoothstep(top - melt, top + melt, p.y);
  if (inside > 0.0 && detail > 0.0) {
    // Crowns further down the slope catch a trace of the moon and are lost below
    float crowns = noise(vec2(tree * 0.9, p.y * 210.0)) * noise(vec2(tree * 2.3 + 7.0, p.y * 380.0));
    leaves += vec3(0.034, 0.042, 0.052) * detail * smoothstep(0.22, 0.62, crowns) * exp(-(top - p.y) * 26.0);
  }
  vec3 rock = mix(leaves, mist, clamp(exp(-y * 38.0) * wisp * 0.75, 0.0, 0.6));
  return mix(col, rock, inside) * NIGHT;
}

// A full moon from a photograph, with a thin glow and a wisp of cloud across it
vec3 moonOver(vec3 col, vec2 p) {
  vec2 q = (p - moon.xy) / max(moon.z, 0.0001);
  float r = length(q);
  if (moon.z <= 0.0 || r > 12.0) return col;
  float window = 1.0 - r / 12.0;
  window *= window;

  float drift = fbm(vec2(q.x * 0.20 - q.y * 0.10 - time * 0.012, q.y * 0.85 + 3.0));
  float cloud = smoothstep(0.34, 0.72, drift);
  float across = (q.y + 0.30 - 0.22 * q.x + (drift - 0.5) * 2.2) / 0.50;
  float wisp = 0.16 * exp(-across * across) + 0.06 * cloud;

  // Light hugging the rim, then the wide glow, both caught by the cloud
  float off = max(r - 0.96, 0.0);
  vec3 bloom = vec3(0.80, 0.87, 1.0) * 0.13 * exp(-off * 2.6)
    + vec3(0.50, 0.64, 0.92) * 0.070 * exp(-off * 0.70);
  bloom *= window * (0.70 + 0.60 * cloud + 0.35 * wisp);
  col = 1.0 - (1.0 - col) * (1.0 - bloom);
  float rim = 1.0 / (moon.z * size.y);
  if (r > 1.0 + rim) return col;
  // The disc fills 0.965 of its picture. The bias keeps it crisp at this small size
  vec3 face = texture2D(moonFace, q * 0.965 * 0.5 + 0.5, -0.6).rgb;
  face = mix(face, vec3(0.52, 0.60, 0.74), wisp);
  return mix(col, face, 1.0 - smoothstep(1.0 - rim, 1.0 + rim, r));
}

// A few faint stars high up, where the air is clear and the moon does not drown them
vec3 stars(vec2 p) {
  float high = smoothstep(0.27, 0.46, p.y);
  if (high <= 0.0) return vec3(0.0);
  vec2 cell = floor(p / 0.052);
  float a = hash(cell * 7.3 + 71.0), b = hash(cell * 5.9 + 137.0), c = hash(cell * 9.7 + 211.0);
  if (c < 0.52) return vec3(0.0);
  vec2 d = p - (cell + 0.15 + 0.7 * vec2(a, b)) * 0.052;
  // Most are barely there; a handful stand out
  float mag = (c - 0.52) / 0.48;
  mag = 0.16 + 0.60 * mag * mag * mag;
  float wide = max(0.00085, 0.75 / size.y);
  float light = mag * exp(-dot(d, d) / (wide * wide)) * high;
  light *= 0.88 + 0.12 * sin(time * (0.5 + a) + b * 40.0);
  light *= moon.z > 0.0 ? smoothstep(2.0, 9.0, length(p - moon.xy) / moon.z) : 1.0;
  light *= 1.0 - 0.75 * smoothstep(0.35, 0.65, fbm(vec2(p.x * span * 1.1 + time * 0.004, p.y * 6.5 - p.x * span * 0.5)));
  return light * mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.92, 0.80), step(0.72, b));
}

// Sky lanterns: thin paper lit from inside by a small flame
vec3 lanternLight(vec3 col, vec2 p) {
  for (int i = 0; i < ${MAX_LANTERNS}; i++) {
    vec4 l = lanterns[i];
    vec2 q = (p - l.xy) / l.z;
    float r = dot(q, q);
    if (l.w <= 0.0 || r > 60.0) continue;
    // Glow in the damp air
    col += l.w * l.w * vec3(1.0, 0.50, 0.21) * (0.036 * exp(-r * 0.085) + 0.20 * exp(-r * 0.70));
    if (r > 2.2) continue;

    // No two are alike: lean, girth, taper and warmth
    float a = hash1(float(i) * 3.0 + 1.0), b = hash1(float(i) * 5.0 + 2.0);
    float c = hash1(float(i) * 7.0 + 4.0);
    float lean = (a - 0.5) * 0.18 + 0.06 * sin(time * 0.21 + a * 40.0);
    q = vec2(q.x + q.y * lean, (q.y - q.x * lean) * (1.05 + 0.12 * c));
    float near = smoothstep(0.012, 0.030, l.z);
    float edge = 0.014 + 1.0 / (l.z * size.y);

    // A soft paper box of four panels, turned a little away from the viewer:
    // fold is where the corner nearest to us stands between the two sides
    float yaw = (0.14 + 0.50 * fract(a * 7.3)) * (mod(float(i), 2.0) < 0.5 ? -1.0 : 1.0) + 0.05 * sin(time * 0.11 + b * 30.0);
    float across = abs(cos(yaw)) + abs(sin(yaw));
    float fold = sign(yaw) * (abs(cos(yaw)) - abs(sin(yaw))) / across;
    float up = clamp((q.y + 1.0) * 0.5, 0.0, 1.0);
    float half_ = (0.44 + 0.175 * across) * (0.96 + 0.08 * b);
    // Sides a little full with warm air, and round shoulders, no two crowns quite alike
    float below = 1.0 - min(up / 0.80, 1.0);
    half_ *= 1.0 - (0.27 - 0.06 * c) * pow(below, 1.45);
    float bend = 0.50 + 0.08 * b;
    float corner = max(up - bend, 0.0) / (1.01 - bend);
    half_ *= pow(max(0.02, 1.0 - corner * corner * corner), 0.47);
    half_ += near * 0.014 * sin(q.y * 6.5 + a * 30.0) * (1.0 - up);
    float u = clamp(q.x / max(half_, 0.05), -1.0, 1.0);
    // Seen from below: the hem is highest at the near corner, the far rim lowest
    // at the far one, and the opening lies between them
    float hem = -0.93 + 0.075 * (1.0 - abs(u - fold) / (1.0 + sign(u - fold) * -fold));
    float mouth = -0.93 - 0.075 * (1.0 - abs(u + fold) / (1.0 + sign(u + fold) * fold));
    float body = (1.0 - smoothstep(half_ - edge, half_ + edge, abs(q.x)))
      * (1.0 - smoothstep(0.955 - edge, 0.955 + edge, q.y + (0.20 + 0.14 * a) * q.x * q.x + (c - 0.5) * 0.12 * q.x))
      * smoothstep(mouth - edge, mouth + edge, q.y);
    if (body <= 0.0) continue;

    // Each panel is lit by itself: brightest in its middle, the turned one dimmer
    float right = smoothstep(fold - 0.05, fold + 0.05, u), second = step(fold, u);
    float panel = mix((u - (fold - 1.0) * 0.5) / ((fold + 1.0) * 0.5),
                      (u - (fold + 1.0) * 0.5) / ((1.0 - fold) * 0.5), second);
    float turned = fold > 0.0 ? right : 1.0 - right;
    // Light falls off from the flame to the crown and round the sides
    float rise = q.y + 0.86;
    float lit = exp(-(u * u * 0.42 + rise * rise * 0.36));
    lit *= (1.04 - 0.16 * panel * panel) * (1.0 - 0.15 * turned);
    if (near > 0.0) {
      // Creases in the thin paper, and the fold where two panels meet
      float turn = panel * 0.5 + second * 3.0 + a * 40.0;
      float crease = noise(vec2(turn * 5.0, q.y * 1.5 + a * 20.0)) - 0.5;
      float fine = noise(vec2(turn * 11.0 - q.y * 2.0, q.y * 4.0 + b * 30.0)) - 0.5;
      lit *= 1.0 + near * (0.22 * crease + 0.12 * fine) * smoothstep(0.0, 0.12, abs(u - fold));
      float ridge = (u - fold) / 0.045;
      lit *= 1.0 - near * 0.13 * exp(-ridge * ridge);
    }
    // Going out, it loses the pale heart first and turns orange, then red
    float alive = min(l.w, 1.0);
    lit *= mix(0.30, 1.0, alive);
    // As a camera sees it: the paper near the flame burns out to a pale yellow,
    // and only the crown and the sides keep their orange
    vec3 deep = mix(vec3(0.46, 0.130, 0.028), vec3(0.50, 0.170, 0.045), b);
    vec3 warm = mix(vec3(0.98, 0.50, 0.15), vec3(1.0, 0.58, 0.23), b);
    vec3 paper = mix(deep, warm, smoothstep(0.08, 0.58, lit));
    paper = mix(paper, vec3(1.0, 0.89, 0.64), smoothstep(0.50, 0.90, lit));
    paper *= 1.0 - 0.22 * u * u * u * u;
    // Under the rim one looks in at the flame itself
    vec2 f = vec2(q.x + lean * 0.4, q.y + 0.84);
    float flame = exp(-(f.x * f.x * 60.0 + f.y * f.y * (f.y > 0.0 ? 22.0 : 90.0)));
    vec2 at = (q.yy - vec2(hem, mouth + 0.018)) / vec2(0.024, 0.020);
    vec2 line = exp(-at * at);
    float inside = 1.0 - smoothstep(-0.03, 0.02, q.y - hem);
    paper = mix(paper, vec3(1.0, 0.72, 0.38) * (1.02 - 0.45 * u * u), near * 0.85 * inside * alive);
    paper *= 1.0 - near * (0.40 * line.x + 0.42 * line.y);
    paper += vec3(0.55, 0.62, 0.55) * flame * alive * alive;
    paper *= vec3(1.0, mix(0.45, 1.0, alive), mix(0.20, 1.0, alive)) * (0.5 + 0.5 * alive) * (0.8 + 0.2 * l.w);
    col = mix(col, paper, body * smoothstep(0.0, 0.90, alive));
  }
  return col;
}

// On water a light becomes a column, broken where the surface tilts away
vec3 lanternColumns(vec2 p, float depth, float tilt, float glint) {
  vec3 col = vec3(0.0);
  for (int i = 0; i < ${MAX_LANTERNS}; i++) {
    vec4 l = lanterns[i];
    float wide = l.z * 0.55 + 0.0015 + depth * 0.018;
    float dx = (p.x - l.x + tilt * (0.006 + depth * 0.09)) / wide;
    dx *= dx;
    if (l.w <= 0.0 || dx > 9.0) continue;
    // Ripples stretch it, a little more on the side towards the viewer
    float tall = 0.006 + l.z * 0.75 + l.y * 0.11;
    float dy = (depth - l.y) / (depth > l.y ? tall * 1.25 : tall);
    col += vec3(1.0, 0.56, 0.20) * l.w * exp(-dx - dy * dy) * l.z / wide;
  }
  return col * (0.10 + 0.75 * glint) * (1.0 - 0.85 * smoothstep(0.12, 0.27, depth));
}

float headlineAt(vec2 p, float blur) {
  vec2 uv = (p - headlineBox.xy) / max(headlineBox.zw, 0.0001);
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  return texture2D(headline, uv, blur).a * inside * step(0.0001, headlineBox.z);
}

// How far the bank at x reaches into the water; the far shore stays level
float bayAt(float x) {
  return smoothstep(0.30, 0.80, abs(x * span - 0.13))
    * (0.004 + 0.011 * noise1(x * 13.0) + 0.005 * noise1(x * 41.0 + 3.0));
}

void main() {
  vec2 p = vec2((gl_FragCoord.x - 0.5 * size.x) / size.y, gl_FragCoord.y / size.y - shore);
  vec3 col;
  float land = smoothstep(0.30, 0.80, abs(p.x * span - 0.13));
  float bay = bayAt(p.x);
  // A tower stands upright: its foot follows the bank at its middle only
  float footing = bayAt(p.x < 0.0 ? pagoda.x : pavilion.x);
  float depth = max(-p.y, 0.0);
  if (p.y >= -bay) {
    vec2 at = vec2(p.x, p.y + bay);
    col = farScene(at, vec2(p.x, p.y + footing), 1.0 / size.y);
    // Overhead the scene meets the page above it
    float roof = smoothstep(0.62 - shore, 1.0 - shore, p.y) * ceiling;
    col = mix(col, GROUND, roof) + stars(p) * (1.0 - roof);
    col = lanternLight(moonOver(col, p), p);
  } else {
    // Ripples shrink towards the far shore, as they do with distance
    float away = 1.0 / (depth + 0.03);
    vec2 w = vec2(p.x * away * 0.42, away * 1.5);
    float swell = ripple(w * vec2(0.7, 1.0) + vec2(time * 0.03, time * 0.12));
    float fine = ripple(w * vec2(8.0, 5.0) + vec2(-time * 0.06, time * 0.30));
    // Wind touches the lake in places and leaves the rest a mirror
    float wind = smoothstep(0.35, 0.72, noise(vec2(p.x * 1.6 + time * 0.012, away * 0.30)));
    float tilt = swell * 0.55 + fine * (0.25 + 0.75 * wind);
    float reach = smoothstep(0.0, 0.16, depth);

    vec2 m = vec2(p.x + tilt * 0.030 * reach, max(depth - bay + tilt * 0.115 * reach, 0.0));
    float mirror = mix(0.86, 0.50, smoothstep(0.0, 0.30, depth));
    float sway = (swell * 0.55 + fine * 0.30) * reach;
    vec2 calm = vec2(p.x + sway * 0.022, max(depth - footing + sway * 0.045, 0.0));
    col = farScene(m, calm, 1.2 / size.y + depth * 0.05) * mirror;
    col += vec3(0.060, 0.074, 0.094) * NIGHT * tilt * (0.3 + reach) * (0.4 + afterglow(vec2(p.x, 0.1)));
    col += lanternColumns(p, depth, tilt,
      smoothstep(-0.04, 0.32, fine + swell * 0.35));
    // The moon's path: glitter that widens and breaks towards the viewer
    float path = (p.x - moon.x + tilt * 0.10 * reach) / (0.022 + depth * 0.26);
    col += vec3(0.42, 0.43, 0.45) * exp(-path * path)
      * smoothstep(0.02, 0.34, fine + swell * 0.5)
      * (1.0 - smoothstep(0.10, 0.22, depth)) * step(0.0001, moon.z);
    vec2 h = vec2(p.x + tilt * 0.016 * reach, depth + tilt * 0.060 * reach);
    col += vec3(0.78, 0.83, 0.92) * headlineAt(h, 0.5 + depth * 16.0)
      * 0.30 * (1.0 - smoothstep(0.0, min(0.17, headlineBox.w * 0.85), depth));
    col = mix(col, GROUND, smoothstep(shore * 0.35, shore * 0.98, depth));
  }
  // Mist drifts over the far water in banks. It climbs the shore softly and thins
  // out along the woods, so it never draws a line from side to side
  float drift = fbm(vec2(p.x * 2.3 - time * 0.012, p.y * 16.0 + time * 0.004 + 6.0));
  float lying = exp(-(p.y > 0.0 ? p.y * 30.0 : -p.y * 75.0));
  lying *= (0.10 + 0.90 * smoothstep(0.32, 0.68, drift)) * (1.0 - 0.72 * land);
  col = mix(col, vec3(0.150, 0.180, 0.222) * NIGHT * (0.70 + 0.6 * afterglow(vec2(p.x, 0.1))), lying * 0.52);
  // Grain hides banding in the dark gradients
  col += (hash(gl_FragCoord.xy + fract(time) * 61.0) - 0.5) * 0.014;
  gl_FragColor = vec4(col, 1.0);
}
`;

/**
 * Lanterns rise in three flights: many small far ones, still
 * large enough to read as lanterns, fewer in the middle, and two to four near ones. The lanterns of a
 * flight share one period, and the larger ones are spaced over it so that low and
 * high are always mixed. Every one grows as it rises, because the wind brings it
 * closer. The periods are 2 : 3 : 4, and the lanes and phases were searched over
 * the whole cycle (624 s) so that no lantern meets another or the moon, or on a
 * phone hides the pagoda: search again after changing a size, lane, climb or period.
 */
interface Flight {
  period: number;
  /** Half height at the water and at the top, in section heights. */
  size: [number, number];
  /** Share of the sky it climbs: a distant lantern stays nearer the horizon. */
  climb: number;
  /** Lane at the shore, lane at the top (-1 to 1 across), start in the period. */
  paths: [number, number, number][];
}

const FLIGHTS: Flight[] = [
  {
    period: 208,
    size: [0.006, 0.01],
    climb: 0.6,
    paths: [
      [0.7, 0.77, 0.356],
      [0.88, 0.95, 0.873],
      [0.89, 0.95, 0.656],
      [0.71, 0.78, 0.849],
      [0.95, 0.95, 0.075],
      [0.88, 0.95, 0.284],
      [-0.83, -0.79, 0.012],
      [-0.77, -0.73, 0.873],
      [-0.84, -0.8, 0.795],
      [-0.8, -0.72, 0.421],
      [-0.38, -0.3, 0.326],
      [-0.28, -0.23, 0.588],
      [-0.22, -0.19, 0.959],
      [0.09, 0.18, 0.116],
      [0.15, 0.22, 0.484],
      [0.23, 0.26, 0.814],
      [0.39, 0.47, 0.911],
    ],
  },
  {
    period: 156,
    size: [0.009, 0.021],
    climb: 0.88,
    paths: [
      [-0.92, -0.92, 0.151],
      [-0.48, -0.29, 0.28],
      [-0.46, -0.26, 0.41],
      [-0.08, -0.15, 0.516],
      [0.06, -0.05, 0.697],
      [0.33, 0.42, 0.768],
      [0.48, 0.32, 0.936],
      [0.82, 0.85, 0.049],
    ],
  },
  {
    period: 104,
    size: [0.019, 0.047],
    climb: 1,
    paths: [
      [0.56, 0.6, 0.337],
      [-0.63, -0.52, 0.54],
      [0.58, 0.67, 0.855],
      [-0.58, -0.65, 0.028],
    ],
  },
];

/** Half as many for a tablet, whose narrower sky fills up sooner. */
const TABLET_FLIGHTS: Flight[] = [
  {
    period: 208,
    size: [0.006, 0.01],
    climb: 0.6,
    paths: [
      [0.69, 0.74, 0.939],
      [0.94, 0.95, 0.275],
      [0.72, 0.8, 0.263],
      [-0.96, -0.93, 0.955],
      [-0.59, -0.32, 0.323],
      [-0.32, -0.28, 0.653],
      [-0.09, -0.05, 0.618],
      [0.3, 0.33, 0.213],
    ],
  },
  {
    period: 156,
    size: [0.009, 0.021],
    climb: 0.88,
    paths: [
      [-0.83, -0.73, 0.231],
      [-0.19, -0.13, 0.366],
      [0.14, -0.05, 0.692],
      [0.83, 0.91, 0.982],
    ],
  },
  {
    period: 104,
    size: [0.019, 0.047],
    climb: 1,
    paths: [
      [0.55, 0.61, 0.363],
      [-0.69, -0.56, 0.594],
      [0.55, 0.46, 0.924],
    ],
  },
];

/** A phone has room for fewer, closer in size, with lanes searched the same way. */
const PHONE_FLIGHTS: Flight[] = [
  {
    period: 208,
    size: [0.0102, 0.0144],
    climb: 0.66,
    paths: [
      [-0.2, -0.09, 0.231],
      [-0.01, 0.09, 0.046],
      [0.08, 0.18, 0.352],
      [0.15, 0.25, 0.771],
      [0.34, 0.36, 0.13],
      [0.62, 0.73, 0.667],
    ],
  },
  {
    period: 156,
    size: [0.013, 0.023],
    climb: 0.9,
    paths: [
      [-0.53, -0.85, 0.191],
      [-0.53, -0.86, 0.542],
      [0.47, 0.55, 0.77],
    ],
  },
  {
    period: 104,
    size: [0.026, 0.044],
    climb: 1,
    paths: [
      [-0.29, -0.46, 0.336],
      [0.85, 0.82, 0.883],
    ],
  },
];

/** Under the closing words on a phone, lanterns keep to the sides. */
const PHONE_CLOSING_FLIGHTS: Flight[] = [
  {
    period: 208,
    size: [0.0102, 0.0144],
    climb: 0.66,
    paths: [
      [0.6, 0.6, 0.688],
      [-0.72, -0.72, 0.197],
      [0.6, 0.6, 0.938],
      [-0.72, -0.72, 0.644],
    ],
  },
  {
    period: 156,
    size: [0.013, 0.023],
    climb: 0.9,
    paths: [
      [0.72, 0.72, 0.26],
      [-0.6, -0.6, 0.546],
    ],
  },
  {
    period: 104,
    size: [0.026, 0.044],
    climb: 1,
    paths: [
      [0.9, 0.9, 0.24],
      [-0.89, -0.89, 0.78],
    ],
  },
];

/** Set to false for the same night without a moon or its glitter. */
const MOON = true;
/** The near side, made from the moon map in NASA's CGI Moon Kit (svs.gsfc.nasa.gov/4720). */
const MOON_PICTURE = "/images/moon.webp";
/** A pagoda and a pavilion on the far shore. */
const TOWERS = true;

/** Over the valley, right of the middle, and clear of the lanterns' lanes. */
const moonAt = (halfWidth: number, sky: number): [number, number, number] => [
  Math.min(0.17, Math.max(0, halfWidth * 0.32 - 0.066)),
  sky * 0.7,
  Math.min(0.022, 0.0155 + halfWidth * 0.0095),
];

const ease = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const chance = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

const FRAME_MS = 1000 / 30;
/** Seconds a lantern takes to light up or go out: longer, and it hangs there as a brown ghost. */
const FADE = 3;

export function NightLake({
  shore,
  headlineRef,
  paused = false,
}: {
  /** Share of the section's height that is water. */
  shore: number;
  /** The element standing on the shore, mirrored in the water. */
  headlineRef?: React.RefObject<HTMLElement | null>;
  paused?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  const wakeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
    if (!paused) wakeRef.current?.();
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    const gl = canvas?.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: "low-power",
    });
    // Without WebGL the section keeps its plain night gradient
    if (!canvas || !host || !gl) return;

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("Night lake:", gl.getProgramInfoLog(program));
      return;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW
    );
    const corner = gl.getAttribLocation(program, "corner");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

    const at = (name: string) => gl.getUniformLocation(program, name);
    const uSize = at("size");
    const uTime = at("time");
    const uLanterns = at("lanterns");
    const uBox = at("headlineBox");
    const uShore = at("shore");
    const uMoon = at("moon");
    const uSpan = at("span");
    const uPagoda = at("pagoda");
    const uPavilion = at("pavilion");
    // Only a scene that follows other content has to fade into it at the top
    gl.uniform1f(at("ceiling"), headlineRef ? 0.5 : 0.95);
    gl.uniform4f(uBox, 0, 0, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(
      gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
      new Uint8Array(4)
    );
    // The moon stays a plain disc until its picture has loaded
    gl.uniform1i(at("moonFace"), 1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(
      gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
      new Uint8Array([212, 210, 205, 255])
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.activeTexture(gl.TEXTURE0);

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const positions = new Float32Array(MAX_LANTERNS * 4);
    let width = 1;
    let height = 1;
    let waterline = shore;
    // Half width and top of the name, which lanterns stay out of
    let nameHalf = 0;
    let nameTop = 0;
    // Where the towers stand and how wide they are to each side
    let towers: { x: number; half: number }[] = [];
    let rafId = 0;
    let last = 0;
    let clock = 0;
    let onScreen = true;
    let disposed = false;

    const paint = () => {
      const halfWidth = width / height / 2;
      const sky = 1 - waterline;
      const phone = width < 640;
      const wide = width < 1200 ? TABLET_FLIGHTS : FLIGHTS;
      const flights = !phone
        ? wide
        : headlineRef
          ? PHONE_FLIGHTS
          : PHONE_CLOSING_FLIGHTS;
      const small = Math.min(1, 0.64 + halfWidth * 0.45);
      let i = 0;
      flights.forEach(({ period, size, climb, paths }, flight) => {
        paths.forEach(([from, to, start], n) => {
          const seed = flight * 20 + n + 1;
          const rise = (clock / period + start) % 1;
          const grown = size[0] + (size[1] - size[0]) * Math.pow(rise, 0.75);
          const z = grown * small * (0.9 + 0.2 * chance(seed + 40));
          const y = 0.012 + z + rise * ((sky - 0.14) * climb - z);
          const lane = from + (to - from) * ease(0.2, 0.95, rise);
          let x =
            lane * halfWidth + Math.sin(clock * 0.13 + seed * 2.4) * z * 0.35;
          // In front of a tower a lantern looks stuck to it: the lanes part around
          // one, each lantern keeping to the side it set out on
          for (const tower of towers) {
            const reach = Math.min(0.14, halfWidth - Math.abs(tower.x) - 0.012);
            const gap = Math.min(reach, tower.half + 0.7 * z + 0.004);
            const side = from * halfWidth < tower.x ? -1 : 1;
            const off = Math.max(0, side * (x - tower.x));
            if (off < reach) x = tower.x + side * (gap + off * (1 - gap / reach));
          }
          const fade = FADE / period;
          const climbing = ((sky - 0.14) * climb - z) * fade;
          const behindName =
            1 - ease(0, 0.06, Math.abs(x) - z * 0.6 - nameHalf);
          const clear = ease(nameTop, nameTop + climbing, y - z);
          // The closing words stand in the middle, and lanterns fade beside them
          const words = headlineRef || phone ? 1 : ease(260, 330, Math.abs(x) * height);
          const light =
            words *
            ease(0, fade, rise) *
            (1 - ease(0.98 - fade, 0.98, rise)) *
            (1 - behindName * (1 - clear));
          const flicker =
            1 +
            Math.sin(clock * (1.7 + chance(seed + 9)) + seed * 7) * 0.05 +
            Math.sin(clock * (5.1 + chance(seed + 3)) + seed * 3) * 0.025;
          positions.set([x, y, z, light * flicker], i * 4);
          i++;
        });
      });
      positions.fill(0, i * 4);
      gl.uniform1f(uTime, clock);
      gl.uniform4fv(uLanterns, positions);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const loop = (now: number) => {
      rafId = 0;
      if (disposed || pausedRef.current || !onScreen || document.hidden) return;
      if (now - last >= FRAME_MS - 2) {
        clock += Math.min(0.1, (now - last) / 1000);
        last = now;
        paint();
      }
      rafId = requestAnimationFrame(loop);
    };
    const wake = () => {
      if (still) paint();
      else if (!rafId) rafId = requestAnimationFrame(loop);
    };
    wakeRef.current = wake;

    const drawHeadline = () => {
      const headline = headlineRef?.current;
      if (!headline) return;
      const style = getComputedStyle(headline);
      const fontSize = parseFloat(style.fontSize);
      const sheet = document.createElement("canvas");
      const ctx = sheet.getContext("2d");
      if (!ctx) return;
      const text = headline.textContent ?? "";
      const lettering = () => {
        ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        ctx.textAlign = "center";
        ctx.fillStyle = "#fff";
      };
      // Measured by its ink, since swashes reach beyond the letters' own boxes
      lettering();
      const font = ctx.measureText(text);
      const inkHalf = Math.max(
        font.actualBoundingBoxLeft,
        font.actualBoundingBoxRight
      );
      const inkTop = font.actualBoundingBoxAscent;
      const boxWidth = 2 * inkHalf + fontSize * 0.1;
      const boxHeight = inkTop + fontSize * 0.05;
      // Powers of two allow mipmaps, which blur the reflection with depth
      sheet.width = 1024;
      sheet.height = 256;
      ctx.scale(sheet.width / boxWidth, sheet.height / boxHeight);
      lettering();
      ctx.fillText(text, boxWidth / 2, boxHeight);
      gl.texImage2D(
        gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet
      );
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(
        gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR
      );
      gl.uniform4f(
        uBox,
        -boxWidth / 2 / height,
        0,
        boxWidth / height,
        boxHeight / height
      );
      // The letters stand in the water at their baseline, not at the box's edge
      const baseline =
        (headline.offsetHeight +
          font.fontBoundingBoxDescent -
          font.fontBoundingBoxAscent) / 2;
      nameHalf = inkHalf / height;
      nameTop = inkTop / height;
      waterline = shore + Math.max(0, baseline || 0) / height;
    };

    if (MOON && headlineRef) {
      const picture = new Image();
      picture.onload = () => {
        if (disposed) return;
        gl.activeTexture(gl.TEXTURE1);
        gl.texImage2D(
          gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture
        );
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(
          gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR
        );
        gl.activeTexture(gl.TEXTURE0);
        wake();
      };
      picture.src = MOON_PICTURE;
    }

    const measure = () => {
      if (disposed) return;
      width = Math.max(1, host.clientWidth);
      height = Math.max(1, host.clientHeight);
      const density = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uSize, canvas.width, canvas.height);
      drawHeadline();
      gl.uniform1f(uShore, waterline);
      // A phone sees only the open middle of the valley: bring its sides in
      const halfWidth = width / height / 2;
      const room = halfWidth - nameHalf;
      const tall = TOWERS ? 1 : 0;
      let pagoda = [0, 0, 0];
      let pavilion = [0, 0, 0];
      if (!headlineRef) {
        // The closing words keep the middle, so both stand well to the sides. On a
        // phone the sides belong to the lanterns
        const roomy = tall && width >= 640 ? 1 : 0;
        // The bank is higher the farther out it is, and the pavilion stands on it
        const out = halfWidth * 0.75;
        const bank = 0.105 * ease(0.3, 1.05, out - 0.13);
        pagoda = [-halfWidth * 0.74, 0.08, 0.092 * roomy];
        pavilion = [out, 0.018 + bank, 0.034 * roomy];
      } else if (room > 0.2) {
        // The wider the scene, the higher the bank they stand on
        const left = -nameHalf - room * 0.46;
        const right = nameHalf + room * 0.42;
        const above = (x: number, usual: number) =>
          Math.max(0, 0.105 * ease(0.3, 1.05, Math.abs(x - 0.13)) - usual);
        pagoda = [left, 0.062 + 1.8 * above(left, 0.07), 0.092 * tall];
        pavilion = [right, 0.03 + 1.3 * above(right, 0.016), 0.034 * tall];
      } else {
        // No room beside the name: the pagoda stands on the slope above it
        pagoda = [-halfWidth * 0.74, 0.09, 0.072 * tall];
      }
      gl.uniform4f(uPagoda, pagoda[0], pagoda[1], pagoda[2], 5);
      gl.uniform4f(uPavilion, pavilion[0], pavilion[1], pavilion[2], 2);
      // A phone has no room for lanes on both sides of its pagoda, so they were
      // searched to stay clear of it
      towers =
        width < 640
          ? []
          : [
              { x: pagoda[0], half: 0.235 * pagoda[2] },
              { x: pavilion[0], half: 0.64 * pavilion[2] },
            ].filter((tower) => tower.half > 0);
      gl.uniform1f(uSpan, Math.max(1, Math.min(2.4, (1.1 * height) / width)));
      // Under the closing words the sky stays empty
      const [moonX, moonY, moonR] = moonAt(width / height / 2, 1 - waterline);
      gl.uniform3f(uMoon, moonX, moonY, MOON && headlineRef ? moonR : 0);
      paint();
      wake();
    };

    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(host);
    // A new font changes the name's width: draw its reflection again
    if (headlineRef?.current) resizeObserver.observe(headlineRef.current);
    const screenObserver = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) wake();
    });
    screenObserver.observe(host);
    document.addEventListener("visibilitychange", wake);
    document.fonts.ready.then(measure);
    document.fonts.addEventListener("loadingdone", measure);

    return () => {
      disposed = true;
      wakeRef.current = null;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      screenObserver.disconnect();
      document.removeEventListener("visibilitychange", wake);
      document.fonts.removeEventListener("loadingdone", measure);
    };
  }, [shore, headlineRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
}
