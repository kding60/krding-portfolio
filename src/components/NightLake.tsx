"use client";

import React, { useEffect, useRef, useState } from "react";

const MAX_LANTERNS = 32;
/** Lanterns that visitors have let go, and rings on the water. */
const MAX_RELEASED = 14;
const MAX_RINGS = 12;
/** Touched lanterns whose sparks are drawn at once. */
const MAX_SPARKS = 3;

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
uniform vec4 released[${MAX_RELEASED}]; // the same, for those let go by a visitor
uniform float afloat[${MAX_RELEASED}]; // how far this side of the far shore each one is
uniform vec4 rings[${MAX_RINGS}]; // x, depth, age, strength
uniform vec4 sparks[${MAX_SPARKS}]; // x, y, half height of a touched lantern, seconds since
uniform float sparking; // how many of them
uniform vec2 touched; // whether there are any released lanterns, any rings
uniform sampler2D headline;
uniform sampler2D moonFace;
uniform sampler2D moonGuests; // painted on the face of the moon
uniform float visit; // how far the guests have come into view
uniform float warmth; // the small moon under the pointer
uniform vec4 stray; // a petal from the moon: x, y, turn, strength
uniform vec2 settled; // how flat it lies on the water, and where it meets it
uniform vec4 headlineBox; // left, bottom, width, height
uniform vec4 moon; // x, y, radius, and the width of its glow; no moon at radius 0
uniform float moonlight; // 1, or less while the moon fades out and in again
uniform float span; // draws the valley closer together on a narrow screen
uniform vec4 pagoda; // x, foot, height, tiers; none at height 0
uniform vec4 pavilion;
uniform vec2 pagodaLamps; // storeys woken by a touch, and how brightly they still burn
uniform vec2 pavilionLamps;
uniform float ceiling; // how far the sky darkens into the page above

const vec3 GROUND = vec3(0.024, 0.039, 0.075);
// Tints everything but the lanterns and the name: a little less red, more blue
const vec3 NIGHT = vec3(0.77, 0.94, 1.24);
// The moon while it has guests: its bright plains and its dark seas
const vec3 PEARL = vec3(0.88, 0.86, 0.80);
const vec3 SEAS = vec3(0.36, 0.41, 0.52);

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
vec3 tower(vec2 p, vec4 t, vec2 lamps, float girth, float soft) {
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
  // Touched, it wakes from the ground up, and every room is lit for a while
  float woken = lamps.y * smoothstep(i, i + 1.0, lamps.x);
  lamp = mix(lamp, 1.25 * mix(0.75, 1.0, front), woken);
  float local = face > 0.5 && face < 1.5 ? v / 0.44 : (abs(v) - 0.72) / 0.28;
  float blur = px / wall * 2.0;
  float pane = 1.0 - smoothstep(0.66 - blur, 0.84 + blur, abs(local));
  pane *= 0.62 + 0.38 * smoothstep(0.0, 0.10 + blur, abs(fract(local * 1.5 + 0.5) - 0.5) - 0.03);
  float glow = smoothstep(0.10 - pf, 0.20 + pf, f) * (1.0 - smoothstep(0.42 - pf, 0.58 + pf, f));
  float lit = body * pane * glow * lamp * (0.62 + 0.55 * f);
  // It spills onto the wall and the underside of the eaves, and is gone at the tips
  float spill = exp(-pow((f - 0.56) / 0.17, 2.0)) * (1.0 - smoothstep(0.25, 0.95, u));
  lit = max(lit, (0.20 + 0.08 * low + 0.16 * woken) * spill * solid * step(f, 0.86));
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
  vec3 built = max(tower(spot, pagoda, pagodaLamps, 0.235, shape), tower(spot, pavilion, pavilionLamps, 0.64, shape));
  built.y *= 0.85 + 0.65 * smoothstep(0.0, 0.008, blurred);
  vec3 timber = mix(vec3(0.017, 0.022, 0.033), mist, 0.08 + 0.40 * exp(-y * 26.0) * wisp);
  col = mix(col, timber + vec3(0.034, 0.042, 0.050) * built.z, built.x * 0.96);
  vec2 halo = (spot - pagoda.xy - vec2(0.0, 0.42 * pagoda.z)) / max(pagoda.z, 0.001) * vec2(2.3, 1.7);
  col += vec3(0.048, 0.021, 0.006) * (1.0 + 1.5 * pagodaLamps.y * min(pagodaLamps.x / 5.0, 1.0)) * exp(-dot(halo, halo)) * step(0.001, pagoda.z);
  halo = (spot - pavilion.xy - vec2(0.0, 0.45 * pavilion.z)) / max(pavilion.z, 0.001) * vec2(0.95, 1.05);
  col += vec3(0.048, 0.021, 0.006) * (1.0 + 1.5 * pavilionLamps.y * min(pavilionLamps.x / 2.0, 1.0)) * exp(-dot(halo, halo)) * step(0.001, pavilion.z);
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

// One petal around d = 0; a pixel is as wide as "pixel" in the units of d
vec3 petal(vec3 col, vec2 d, float grown, float pixel, float turn, float tint, float light, float open) {
  d = vec2(d.x * cos(turn) + d.y * sin(turn), d.y * cos(turn) - d.x * sin(turn));
  // Tumbling, it shows its face and then its edge
  d.y /= mix(0.45 + 0.55 * abs(sin(turn * 1.3 + tint * 9.0)), 1.0, open);
  d /= grown;
  // Narrow where it was held, round at the end, with a small notch there
  float along = d.x / 2.6 + 0.5;
  float end = clamp(along + 0.15 * exp(-14.0 * d.y * d.y), 0.0, 1.0);
  float inside = smoothstep(0.0, 1.4 * pixel / grown, 2.2 * max(along, 0.0) * sqrt(1.0 - end) - abs(d.y));
  vec3 pink = mix(vec3(0.95, 0.60, 0.69), vec3(1.0, 0.80, 0.84), tint);
  return mix(col, mix(vec3(0.86, 0.36, 0.49), pink, smoothstep(0.05, 0.65, along)), inside * light);
}

// Petals drifting down past the guests on the moon
vec3 blossoms(vec3 col, vec2 q) {
  for (int i = 0; i < 9; i++) {
    float a = hash1(float(i) * 3.0 + 5.0), b = hash1(float(i) * 7.0 + 9.0);
    float fall = fract(b + time * (0.030 + 0.016 * a));
    vec2 d = q - vec2(1.7 * (a - 0.5) + 0.10 * sin(time * (0.5 + 0.3 * b) + a * 40.0) - 0.15 * fall, 1.0 - 2.0 * fall);
    float light = smoothstep(0.0, 0.12, fall) * (1.0 - smoothstep(0.80, 0.92, fall)) * smoothstep(0.5, 1.0, visit);
    col = petal(col, d, 0.021 + 0.009 * b, 1.0 / (moon.z * size.y), time * (0.6 + 0.6 * b) + a * 30.0, b, 0.95 * light, 0.0);
  }
  return col;
}

// A full moon from a photograph, with a thin glow and a wisp of cloud across it
vec3 moonOver(vec3 col, vec2 p) {
  vec2 q = (p - moon.xy) / max(moon.z, 0.0001);
  float r = length(q);
  // The glow keeps its width when the moon comes closer
  float beyond = (r - 1.0) * moon.z / max(moon.w, 0.0001);
  if (moon.z <= 0.0 || beyond > 11.0) return col;
  float window = 1.0 - max(beyond + 1.0, 0.0) / 12.0;
  window *= window;

  vec2 air = (p - moon.xy) / moon.w;
  float drift = fbm(vec2(air.x * 0.20 - air.y * 0.10 - time * 0.012, air.y * 0.85 + 3.0));
  float cloud = smoothstep(0.34, 0.72, drift);
  float across = (q.y + 0.30 - 0.22 * q.x + (drift - 0.5) * 2.2) / 0.50;
  float wisp = 0.16 * exp(-across * across) + 0.06 * cloud;

  // Light hugging the rim, then the wide glow, both caught by the cloud
  float off = max(beyond + 0.04, 0.0);
  vec3 bloom = vec3(0.80, 0.87, 1.0) * 0.13 * exp(-off * 2.6)
    + vec3(0.50, 0.64, 0.92) * 0.070 * exp(-off * 0.70);
  bloom *= mix(vec3(1.0), vec3(1.25, 0.95, 0.60), max(visit, 0.7 * warmth)) * (1.0 + 0.9 * warmth) * window * (0.70 + 0.60 * cloud + 0.35 * wisp) * moonlight;
  col = 1.0 - (1.0 - col) * (1.0 - bloom);
  float rim = 1.0 / (moon.z * size.y);
  if (r > 1.0 + rim) return col;
  // The disc fills 0.965 of its picture. The bias keeps it crisp at this small size
  vec3 face = texture2D(moonFace, q * 0.965 * 0.5 + 0.5, -0.6).rgb;
  // Under the pointer it takes on a little of the pearl that is to come
  face *= mix(vec3(1.0), vec3(1.07, 1.02, 0.91), warmth);
  if (visit > 0.0) {
    // The hem and ribbons stir. They come into view from the rabbit's side to hers
    float hem = smoothstep(0.25, -0.65, q.y);
    vec2 at = q + hem * vec2(0.010 * sin(time * 0.9 + q.y * 5.0 + q.x * 2.0), 0.006 * sin(time * 0.7 + q.x * 6.0));
    vec4 guests = texture2D(moonGuests, at * 0.965 * 0.5 + 0.5, -0.5);
    guests *= smoothstep(0.0, 1.0, visit * 2.5 - (q.x * 0.5 + 0.5) - 0.5 * noise(q * 3.5 + 5.0));
    // The moon turns to pearl with blue-grey seas. Tinted gold, the seas
    // looked like mustard
    float lum = dot(face, vec3(0.333));
    face = mix(face, mix(SEAS, PEARL, smoothstep(0.25, 0.95, lum)), smoothstep(0.0, 0.6, visit));
    // A soft blue shade close around them, or the pale ribbons and the rabbit fade into it
    float close = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 aside = 0.018 * vec2(i < 2 ? -1.0 : 1.0, i == 0 || i == 2 ? -1.0 : 1.0);
      close += texture2D(moonGuests, (at + aside) * 0.965 * 0.5 + 0.5, 2.0).a;
    }
    face *= mix(vec3(1.0), vec3(0.62, 0.69, 0.83), 0.38 * smoothstep(0.0, 0.5, close / 4.0) * smoothstep(0.3, 1.0, visit));
    face = face * (1.0 - guests.a) + guests.rgb;
    face = blossoms(face, q);
  }
  face = mix(face, vec3(0.52, 0.60, 0.74), wisp);
  return mix(col, face, moonlight * (1.0 - smoothstep(1.0 - rim, 1.0 + rim, r)));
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
  light *= moon.z > 0.0 ? mix(1.0, smoothstep(2.0, 9.0, (length(p - moon.xy) - moon.z) / moon.w + 1.0), moonlight) : 1.0;
  light *= 1.0 - 0.75 * smoothstep(0.35, 0.65, fbm(vec2(p.x * span * 1.1 + time * 0.004, p.y * 6.5 - p.x * span * 0.5)));
  return light * mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.92, 0.80), step(0.72, b));
}

// Sky lanterns: thin paper lit from inside by a small flame
vec3 lantern(vec3 col, vec2 p, vec4 l, float id) {
  vec2 q = (p - l.xy) / l.z;
  float r = dot(q, q);
  if (l.w <= 0.0 || r > 60.0) return col;
  // Glow in the damp air
  // Touched, it burns up to twice as bright, and its light reaches farther
  float blaze = smoothstep(1.10, 1.95, l.w);
  col += l.w * l.w * mix(vec3(1.0, 0.50, 0.21), vec3(1.0, 0.57, 0.16), blaze) * (0.036 * exp(-r * (0.085 - 0.020 * blaze)) + 0.20 * exp(-r * 0.70));
  if (r > 2.2) return col;

  // No two are alike: lean, girth, taper and warmth
  float a = hash1(id * 3.0 + 1.0), b = hash1(id * 5.0 + 2.0);
  float c = hash1(id * 7.0 + 4.0);
  float lean = (a - 0.5) * 0.18 + 0.06 * sin(time * 0.21 + a * 40.0);
  q = vec2(q.x + q.y * lean, (q.y - q.x * lean) * (1.05 + 0.12 * c));
  float near = smoothstep(0.012, 0.030, l.z);
  float edge = 0.014 + 1.0 / (l.z * size.y);

  // A soft paper box of four panels, turned a little away from the viewer:
  // fold is where the corner nearest to us stands between the two sides
  float yaw = (0.14 + 0.50 * fract(a * 7.3)) * (mod(id, 2.0) < 0.5 ? -1.0 : 1.0) + 0.05 * sin(time * 0.11 + b * 30.0);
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
  if (body <= 0.0) return col;

  // Each panel is lit by itself: brightest in its middle, the turned one dimmer
  float right = smoothstep(fold - 0.05, fold + 0.05, u), second = step(fold, u);
  float panel = mix((u - (fold - 1.0) * 0.5) / ((fold + 1.0) * 0.5),
                    (u - (fold + 1.0) * 0.5) / ((1.0 - fold) * 0.5), second);
  float turned = fold > 0.0 ? right : 1.0 - right;
  // Light falls off from the flame to the crown and round the sides
  float rise = q.y + 0.86;
  float lit = exp(-(u * u * (0.42 - 0.16 * blaze) + rise * rise * (0.36 - 0.20 * blaze)));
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
  float flame = exp(-(f.x * f.x * (60.0 - 22.0 * blaze) + f.y * f.y * (f.y > 0.0 ? mix(22.0, 3.2, blaze) : 90.0)));
  vec2 at = (q.yy - vec2(hem, mouth + 0.018)) / vec2(0.024, 0.020);
  vec2 line = exp(-at * at);
  float inside = 1.0 - smoothstep(-0.03, 0.02, q.y - hem);
  paper = mix(paper, vec3(1.0, 0.72, 0.38) * (1.02 - 0.45 * u * u), near * 0.85 * inside * alive);
  paper *= 1.0 - near * (0.40 * line.x + 0.42 * line.y);
  paper += vec3(0.55, 0.62, 0.55) * flame * alive * alive;
  paper *= vec3(1.0, mix(0.45, 1.0, alive), mix(0.20, 1.0, alive)) * (0.5 + 0.5 * alive) * (0.8 + 0.2 * l.w);
  col = mix(col, paper, body * smoothstep(0.0, 0.90, alive));
  return col;
}

// Sparks from a touched lantern: they drip from the flame through the open bottom, spread a
// little, drift down ever slower against the air, twinkle and go out one by one
vec3 sparkle(vec3 col, vec2 p, vec4 s, float id) {
  vec2 q = (p - s.xy) / s.z;
  if (s.w <= 0.0 || abs(q.x) > 2.0 || q.y > -0.4 || q.y < -7.5) return col;
  float dot_ = 1.0 / (s.z * size.y);
  for (int i = 0; i < 11; i++) {
    float n = float(i) + id * 13.0;
    float a = hash1(n * 3.0 + 1.0), b = hash1(n * 5.0 + 2.0), c = hash1(n * 7.0 + 4.0);
    float age = s.w - 0.05 - 0.75 * a, u = age / (1.1 + 1.3 * b);
    if (age <= 0.0 || u >= 1.0) continue;
    float y = -0.90 - (1.9 + 1.5 * c) * (age - (1.0 - exp(-1.7 * age)) / 1.7);
    float x = (b - 0.5) * 0.5 + (hash1(n * 11.0 + 7.0) - 0.5) * 2.4 * (1.0 - exp(-1.6 * age)) + 0.10 * sin(age * (2.5 + 2.0 * b) + a * 40.0) * u;
    vec2 d = q - vec2(x, y);
    float wide = max(0.050 * (1.0 - 0.5 * u), 0.9 * dot_);
    float shine = (1.0 - u) * (1.0 - u * u) * (0.75 + 0.25 * sin(age * 23.0 + b * 40.0)) * min(age * 12.0, 1.0);
    // Falling, they draw out a little
    float r = (d.x * d.x + d.y * d.y * 0.45) / (wide * wide);
    col += shine * (mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.80, 0.46), 1.0 - u) * 1.1 * exp(-r) + vec3(1.0, 0.45, 0.16) * 0.10 * exp(-r * 0.07));
  }
  return col;
}

vec3 lanternLight(vec3 col, vec2 p) {
  for (int i = 0; i < ${MAX_LANTERNS}; i++) col = lantern(col, p, lanterns[i], float(i));
  return col;
}

// On water a light becomes a column, broken where the surface tilts away. deep is
// how far below the far shore its middle lies: as far as the lantern is above
vec3 lanternColumn(vec2 p, float depth, float tilt, vec4 l, float deep) {
  float wide = l.z * 0.55 + 0.0015 + depth * 0.018;
  float dx = (p.x - l.x + tilt * (0.006 + depth * 0.09)) / wide;
  dx *= dx;
  if (l.w <= 0.0 || dx > 9.0) return vec3(0.0);
  // Ripples stretch it, a little more on the side towards the viewer
  float tall = 0.006 + l.z * 0.75 + deep * 0.11;
  float dy = (depth - deep) / (depth > deep ? tall * 1.25 : tall);
  return vec3(1.0, 0.56, 0.20) * l.w * exp(-dx - dy * dy) * l.z / wide;
}

vec3 lanternColumns(vec2 p, float depth, float tilt, float glint) {
  vec3 col = vec3(0.0);
  for (int i = 0; i < ${MAX_LANTERNS}; i++)
    col += lanternColumn(p, depth, tilt, lanterns[i], lanterns[i].y);
  col *= 1.0 - 0.85 * smoothstep(0.12, 0.27, depth);
  // One let go nearby is mirrored nearby, and only on this side of itself
  if (touched.x > 0.0) for (int i = 0; i < ${MAX_RELEASED}; i++) {
    float g = afloat[i];
    col += lanternColumn(p, depth, tilt, released[i], released[i].y + 2.0 * g)
      * smoothstep(g - 0.004, g + 0.004, depth)
      * (1.0 - 0.85 * smoothstep(0.12, 0.27, depth - g));
  }
  return col * (0.10 + 0.75 * glint);
}

// Rings that spread where the water was touched: how the surface leans, across and
// towards the viewer. They are round on the lake, so the eye sees them flattened
vec2 ringsAt(float x, float depth) {
  vec2 lean = vec2(0.0);
  float away = 1.0 / (depth + 0.03);
  for (int i = 0; i < ${MAX_RINGS}; i++) {
    vec4 d = rings[i];
    if (d.w <= 0.0) continue;
    float there = 1.0 / (d.y + 0.03);
    // Far ones are drawn larger than life, or they would be too fine to see
    vec2 q = vec2(x * away - d.x * there, 1.1 * (there - away)) / pow(there / 3.0, 0.75);
    float r = length(q), front = 0.05 + 0.40 * pow(d.z, 0.85);
    float behind = front - r;
    if (behind < -0.05 || behind > 0.75) continue;
    float wave = sin(behind * 52.0) * smoothstep(-0.03, 0.04, behind) * exp(-max(behind, 0.0) * 5.5);
    lean += q / max(r, 0.02) * wave * d.w * exp(-d.z * 0.95) / (0.6 + front);
  }
  return 1.7 * lean * smoothstep(0.004, 0.05, depth);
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
  // Air and water share one call of farScene. A compiler copies a function into every
  // call, and with two the lake took a tenth of a second longer to appear
  bool air = p.y >= -bay;
  vec2 at = vec2(p.x, p.y + bay), spot = vec2(p.x, p.y + footing), ring = vec2(0.0);
  float soft = 1.0 / size.y, swell = 0.0, fine = 0.0, tilt = 0.0, reach = 0.0;
  if (!air) {
    // Ripples shrink towards the far shore, as they do with distance
    float away = 1.0 / (depth + 0.03);
    vec2 w = vec2(p.x * away * 0.42, away * 1.5);
    swell = ripple(w * vec2(0.7, 1.0) + vec2(time * 0.03, time * 0.12));
    fine = ripple(w * vec2(8.0, 5.0) + vec2(-time * 0.06, time * 0.30));
    // Wind touches the lake in places and leaves the rest a mirror
    float wind = smoothstep(0.35, 0.72, noise(vec2(p.x * 1.6 + time * 0.012, away * 0.30)));
    tilt = swell * 0.55 + fine * (0.25 + 0.75 * wind);
    reach = smoothstep(0.0, 0.16, depth);
    if (touched.y > 0.0) ring = ringsAt(p.x, depth);

    at = vec2(p.x + tilt * 0.030 * reach + ring.x * 0.020, max(depth - bay + tilt * 0.115 * reach + ring.y * 0.050, 0.0));
    float sway = (swell * 0.55 + fine * 0.30) * reach;
    spot = vec2(p.x + sway * 0.022 + ring.x * 0.012, max(depth - footing + sway * 0.045 + ring.y * 0.025, 0.0));
    soft = 1.2 / size.y + depth * 0.05;
  }
  col = farScene(at, spot, soft);
  if (air) {
    // Overhead the scene meets the page above it
    float roof = smoothstep(0.62 - shore, 1.0 - shore, p.y) * ceiling;
    col = mix(col, GROUND, roof) + stars(p) * (1.0 - roof);
    col = lanternLight(moonOver(col, p), p);
  } else {
    col *= mix(0.86, 0.50, smoothstep(0.0, 0.30, depth));
    col += vec3(0.060, 0.074, 0.094) * NIGHT * tilt * (0.3 + reach) * (0.4 + afterglow(vec2(p.x, 0.1)));
    col += lanternColumns(vec2(p.x + ring.x * 0.030, p.y), depth, tilt,
      smoothstep(-0.04, 0.32, fine + swell * 0.35 + ring.y * 0.5));
    // The moon's path: glitter that widens and breaks towards the viewer
    // A closer moon lays down a wider one
    float closer = clamp((moon.z / max(moon.w, 0.0001) - 1.0) / 3.0, 0.0, 1.0);
    float path = (p.x - moon.x + tilt * 0.10 * reach) / ((0.022 + depth * 0.26) * (1.0 + 1.1 * closer));
    col += vec3(0.42, 0.43, 0.45) * mix(vec3(1.0), PEARL / 0.88, visit) * (1.0 + 0.3 * closer) * exp(-path * path)
      * smoothstep(0.02, 0.34, fine + swell * 0.5)
      * (1.0 - smoothstep(0.10, 0.22, depth)) * step(0.0001, moon.z) * moonlight;
    vec2 h = vec2(p.x + tilt * 0.016 * reach + ring.x * 0.014, depth + tilt * 0.060 * reach + ring.y * 0.030);
    col += vec3(0.78, 0.83, 0.92) * headlineAt(h, 0.5 + depth * 16.0)
      * 0.30 * (1.0 - smoothstep(0.0, min(0.17, headlineBox.w * 0.85), depth));
    // Their near slopes catch the sky, and the hollows between them are dark
    vec3 sheen = vec3(0.115, 0.140, 0.175) * NIGHT * ring.y;
    col += sheen * 0.5;
    col = max(mix(col, GROUND, smoothstep(shore * 0.35, shore * 0.98, depth)) + sheen * 0.5, 0.0);
  }
  // Mist drifts over the far water in banks. It climbs the shore softly and thins
  // out along the woods, so it never draws a line from side to side
  float drift = fbm(vec2(p.x * 2.3 - time * 0.012, p.y * 16.0 + time * 0.004 + 6.0));
  float lying = exp(-(p.y > 0.0 ? p.y * 30.0 : -p.y * 75.0));
  lying *= (0.10 + 0.90 * smoothstep(0.32, 0.68, drift)) * (1.0 - 0.72 * land);
  col = mix(col, vec3(0.150, 0.180, 0.222) * NIGHT * (0.70 + 0.6 * afterglow(vec2(p.x, 0.1))), lying * 0.52);
  if (touched.x > 0.0) for (int i = 0; i < ${MAX_RELEASED}; i++) col = lantern(col, p, released[i], float(i) + 40.0);
  if (sparking > 0.0) for (int i = 0; i < ${MAX_SPARKS}; i++) col = sparkle(col, p, sparks[i], float(i));
  if (stray.w > 0.0) {
    float lies = settled.x;
    vec2 d = p - stray.xy;
    // Its image in the water rises to meet it
    vec2 m = vec2(d.x + 0.0016 * sin(p.y * 900.0 + time * 3.0), 2.0 * settled.y - p.y - stray.y);
    if (p.y < 0.0 && dot(m, m) < 0.0002)
      col = petal(col, m, 0.0068, 3.0 / size.y, stray.z, 0.4, 0.26 * stray.w * (1.0 - lies), 0.0);
    // Afloat it is seen from the side, rocks a little, and shades the water under it
    d.y += lies * 0.0007 * sin(time * 1.7 + d.x * 160.0);
    d.y /= mix(1.0, 0.36, lies);
    vec2 under = (d + vec2(0.0, 0.0040)) / 0.0085;
    col *= 1.0 - 0.40 * lies * stray.w * exp(-dot(under, under));
    if (dot(d, d) < 0.0002) {
      vec3 lit = petal(col, d, 0.0068, 1.0 / size.y, stray.z, 0.4, 0.88 * stray.w, lies);
      col = mix(lit, mix(col, lit, 0.80) * vec3(0.90, 0.92, 1.0), lies);
    }
  }
  // Grain hides banding in the dark gradients
  col += (hash(gl_FragCoord.xy + fract(time) * 61.0) - 0.5) * 0.014;
  gl_FragColor = vec4(col, 1.0);
}
`;

/**
 * Lanterns rise in two flights, medium and large ones, not far apart in size: twice as
 * large, they looked like a different kind. There are no small far ones: they read as
 * dots. Every one grows as it rises, because the wind brings it closer. All of them rise
 * at one pace, so the sky stays as evenly filled as it was laid out: with two paces the
 * fast ones kept catching up, and bunches and holes came and went. The lanes and starts
 * were searched over the whole cycle, together with those the lake lets go itself (OWN),
 * for the smallest holes in the sky and as many on the left as on the right, with the
 * middles of any two at least two lantern heights apart from 320 to 2560 px wide. None
 * meets the moon, or on a phone hides the pagoda, none hangs half lit at the edge of the
 * name, and the sky never empties or fills up: search again after changing a size, lane,
 * climb or period.
 * On a wide screen a lane that leans by more than about 0.1 slides sideways faster than
 * it rises, and seems to flee to the edge.
 */
interface Flight {
  period: number;
  /** Half height at the water and at the top, in section heights. */
  size: [number, number];
  /** How much they differ in size: 0.1 is a tenth larger or smaller. */
  vary: number;
  /** Share of the sky it climbs: a distant lantern stays nearer the horizon. */
  climb: number;
  /** Lane at the shore, lane at the top (-1 to 1 across), start in the period. */
  paths: [number, number, number][];
}

const FLIGHTS: Flight[] = [
  {
    period: 156,
    size: [0.025, 0.033],
    vary: 0.08,
    climb: 0.9,
    paths: [
      [0.354, 0.368, 0.549],
      [0.805, 0.763, 0.266],
      [0.12, 0.074, 0.646],
      [-0.904, -0.929, 0.759],
      [-0.81, -0.767, 0.252],
      [-0.079, -0.111, 0.827],
      [0.097, 0.07, 0.18],
    ],
  },
  {
    period: 156,
    size: [0.028, 0.041],
    vary: 0.1,
    climb: 1,
    paths: [
      [-0.348, -0.354, 0.898],
      [-0.273, -0.242, 0.383],
      [-0.65, -0.612, 0.667],
      [0.546, 0.502, 0.048],
      [0.93, 0.93, 0.735],
    ],
  },
];

/** Fewer for a tablet, whose narrower sky fills up sooner. */
const TABLET_FLIGHTS: Flight[] = [
  {
    period: 156,
    size: [0.025, 0.033],
    vary: 0.08,
    climb: 0.9,
    paths: [
      [0.847, 0.871, 0.067],
      [0.343, 0.372, 0.799],
      [0.598, 0.594, 0.343],
      [-0.046, -0.094, 0.179],
    ],
  },
  {
    period: 156,
    size: [0.028, 0.041],
    vary: 0.1,
    climb: 1,
    paths: [
      [-0.576, -0.58, 0.828],
      [-0.174, -0.179, 0.526],
      [-0.802, -0.753, 0.558],
    ],
  },
];

/** A phone has room for fewer, closer in size, with lanes searched the same way. */
const PHONE_FLIGHTS: Flight[] = [
  {
    period: 156,
    size: [0.028, 0.035],
    vary: 0.08,
    climb: 0.92,
    paths: [
      [-0.568, -0.667, 0.089],
      [-0.393, -0.486, 0.76],
      [-0.529, -0.62, 0.434],
    ],
  },
  {
    period: 156,
    size: [0.03, 0.041],
    vary: 0.08,
    climb: 1,
    paths: [
      [0.414, 0.492, 0.082],
      [0.438, 0.473, 0.437],
      [0.668, 0.767, 0.745],
    ],
  },
];

/**
 * Beside the closing words on a phone or tablet, lanterns keep to the sides. There is no
 * room there to pass each other, so all of them rise at one pace.
 */
const CLOSING_FLIGHTS: Flight[] = [
  {
    period: 130,
    size: [0.028, 0.035],
    vary: 0.08,
    climb: 0.92,
    paths: [
      [0.89, 0.89, 0.42],
      [0.86, 0.86, 0.92],
    ],
  },
  {
    period: 130,
    size: [0.03, 0.037],
    vary: 0.08,
    climb: 1,
    paths: [
      [-0.87, -0.87, 0.17],
      [-0.9, -0.9, 0.67],
    ],
  },
];

/** Set to false for the same night without a moon or its glitter. */
const MOON = true;
/** The near side, made from the moon map in NASA's CGI Moon Kit (svs.gsfc.nasa.gov/4720). */
const MOON_PICTURE = "/images/moon.webp";
/**
 * Touch the moon and it comes closer, with Chang'e and the Jade Rabbit on it. Their
 * picture was made with Gemini and cut out for this page. The near moon is the same
 * map as the small one. Neither is loaded before it is needed.
 */
const NEAR_MOON_PICTURE = "/images/moon-near.webp";
const GUESTS_PICTURE = "/images/moon-guests.webp";
/** Seconds they stay before the moon goes back by itself. */
const VISIT = 14;
/**
 * Until someone has touched the moon, a petal falls from it now and then and settles
 * on the water. It is the only hint, so it must not become a shower.
 */
const STRAY = { first: 5, every: 20, fall: 11, rest: 5 };
/** A pagoda and a pavilion on the far shore. */
const TOWERS = true;

/** Over the valley, right of the middle, and clear of the lanterns' lanes. */
const moonAt = (halfWidth: number, sky: number): [number, number, number] => [
  Math.min(0.17, Math.max(0, halfWidth * 0.32 - 0.066)),
  sky * 0.7,
  Math.min(0.033, 0.0177 + halfWidth * 0.0192),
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
/** How fast the flights rise. It speeds up their whole cycle alike, so the search still holds. */
const PACE = 1.6;
/** Seconds until the sky of the hero looks the same again. */
const CYCLE = 156 / PACE;
/** They sway three times in that cycle. */
const SWAY = (2 * Math.PI * 3) / 156;
/** Seconds a lantern takes to light up or go out: longer, and it hangs there as a brown ghost. */
const FADE = 3;

/** A lantern let go by a visitor. It rises a little faster than a near one of the others. */
interface Released {
  born: number;
  /** Set when it has to go out before its time, to make room. */
  leaving: number | null;
  x: number;
  speed: number;
  /** Its height a moment ago, which tells how fast it rises. */
  height: number | null;
  /** How far below the far shore it was put on the water. */
  from: number;
  seed: number;
  /** Which way the air carries it: -0.5 to 0.5. */
  breeze: number;
  /** Let go by the lake and not by a visitor. */
  own?: boolean;
}
const RELEASED_LIFE = 100;

/** What a visitor can also do without a pointer. */
export interface LakeActions {
  release: () => void;
  touchMoon: () => void;
}
/** Where the moon's guests are named, in pixels from the section's middle and top. */
export interface MoonVisit {
  x: number;
  y: number;
  radius: number;
}

/**
 * A touched lantern: its flame leaps up and flutters, and settles over three seconds. The
 * heat fills the paper with light, lifts it a little, and a few sparks drip from under the rim.
 */
interface Flare {
  born: number;
  /** How much brighter it is now, 0 to about 1. It follows the flame, so a second touch never jolts. */
  heat: number;
  /** How far it was lifted, in half heights, and how fast it moves. */
  lift: number;
  speed: number;
}
const flame = (age: number) =>
  ease(0, 0.1, age) *
  (1 - ease(0.35, 3, age)) *
  (1 + 0.2 * Math.sin(age * 19) * (1 - ease(0.4, 2, age)));
const FLARE_LIFE = 8;
/** Seconds until the last spark is out. */
const SPARKS_LIFE = 3.2;
/** Seconds a touched tower takes to wake one storey, and stays awake. */
const WAKE = { storey: 0.34, stay: 7, dim: 3 };
/**
 * Now and then the lake lets one go itself, from the near water, on the left and on the
 * right in turn. It gives the water depth and shows visitors that they can do it too.
 * They share the cycle of the flights, evenly spread over it, so they were part of the same
 * search. Each has its place between the name and the edge (on a tablet, from the middle
 * to the edge), its share of the water's depth, and the breeze that leans it. The first is
 * on its way when the page opens. None where there is no room beside the name, as on a phone.
 */
const OWN = {
  desktop: [
    [0.159, 0.4, 0.098],
    [0.361, 0.4, -0.139],
  ],
  tablet: [
    [0.7, 0.4, -0.018],
    [0.731, 0.4, 0.045],
  ],
};
const OWN_BEFORE = 17;

export function NightLake({
  shore,
  headlineRef,
  paused = false,
  onReady,
  onVisit,
}: {
  /** Share of the section's height that is water. */
  shore: number;
  /** The element standing on the shore, mirrored in the water. */
  headlineRef?: React.RefObject<HTMLElement | null>;
  paused?: boolean;
  /** Hands over what can be done without a pointer, once the lake is drawn. */
  onReady?: (actions: LakeActions | null) => void;
  /** Tells when the moon's guests are in view, and when they leave. */
  onVisit?: (visit: MoonVisit | null) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  const wakeRef = useRef<(() => void) | null>(null);
  const [lake, setLake] = useState<{
    gl: WebGLRenderingContext;
    program: WebGLProgram;
  } | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
    if (!paused) wakeRef.current?.();
  }, [paused]);

  // The shader takes a few tenths of a second to compile. Asking for the result at once
  // would freeze the page for that long, so it compiles beside it and is asked for later
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId = 0;
    const prepare = () => {
      const gl = canvas.getContext("webgl", {
        alpha: false,
        antialias: false,
        depth: false,
        powerPreference: "low-power",
      });
      // Without WebGL the section keeps its plain night gradient
      if (!gl) return;
      // On its way while the shader compiles. A preload in the page's head would be
      // earlier still, but it held up the still lake and the scripts
      if (MOON && headlineRef) new Image().src = MOON_PICTURE;
      const parallel = gl.getExtension("KHR_parallel_shader_compile");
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
      const check = () => {
        const waiting =
          parallel &&
          !gl.isContextLost() &&
          !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR);
        if (waiting) {
          rafId = requestAnimationFrame(check);
        } else if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
          setLake({ gl, program });
        } else {
          console.error("Night lake:", gl.getProgramInfoLog(program));
        }
      };
      check();
    };
    // The closing lake waits until the visitor is on the way to it
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        prepare();
      },
      { rootMargin: "1500px 0px" }
    );
    if (headlineRef) prepare();
    else observer.observe(canvas);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(rafId);
    };
  }, [headlineRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host || !lake) return;
    const { gl, program } = lake;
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
    const uMoonlight = at("moonlight");
    const uSpan = at("span");
    const uPagoda = at("pagoda");
    const uPavilion = at("pavilion");
    const uPagodaLamps = at("pagodaLamps");
    const uPavilionLamps = at("pavilionLamps");
    const uReleased = at("released");
    const uSparks = at("sparks");
    const uSparking = at("sparking");
    const uAfloat = at("afloat");
    const uRings = at("rings");
    const uTouched = at("touched");
    const uVisit = at("visit");
    const uWarmth = at("warmth");
    const uStray = at("stray");
    const uSettled = at("settled");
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
    gl.uniform1i(at("moonGuests"), 2);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(
      gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
      new Uint8Array(4)
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.activeTexture(gl.TEXTURE0);

    // The lake moves gently enough to go on. Only the moon must not rush at the viewer
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const touchOnly = window.matchMedia("(hover: none)").matches;
    const positions = new Float32Array(MAX_LANTERNS * 4);
    let width = 1;
    let height = 1;
    let waterline = shore;
    // Half width and top of the name, which lanterns stay out of
    let nameHalf = 0;
    let nameTop = 0;
    // Where the towers stand and how wide they are to each side
    let towers: { x: number; half: number }[] = [];
    /** The same towers as x, middle and half height, for the released lanterns. */
    let landmarks: number[][] = [];
    let rafId = 0;
    let last = 0;
    let clock = 0;
    let onScreen = true;
    let disposed = false;

    // What visitors do: lanterns let go, rings on the water, a closer look at the moon
    const slots: (Released | null)[] = Array(MAX_RELEASED).fill(null);
    const releasedAt = new Float32Array(MAX_RELEASED * 4);
    const afloat = new Float32Array(MAX_RELEASED);
    const drops: { x: number; depth: number; born: number; strength: number }[] = [];
    const ringsAt = new Float32Array(MAX_RINGS * 4);
    let releases = 0;
    let moonWanted = false;
    let moonReady = false;
    let moonNear = 0;
    let guests = 0;
    let visitLeft = 0;
    let moonFound = false;
    let overMoon = false;
    /** Touched, but its pictures are still on their way. */
    let opening = false;
    let warmth = 0;
    let strays = 0;
    let strayBorn = STRAY.first;
    let strayLanded = false;
    let visiting = false;
    /** When each lantern was last touched, by place in the flights or by seed. */
    const flares = new Map<number, Flare>();
    const sparks: { x: number; y: number; z: number; born: number }[] = [];
    const sparksAt = new Float32Array(MAX_SPARKS * 4);
    /** When the pagoda and the pavilion were last touched. */
    const wokenAt = [-Infinity, -Infinity];
    const heatOf = (id: number) => 1 + (flares.get(id)?.heat ?? 0);
    const liftOf = (id: number) => flares.get(id)?.lift ?? 0;
    const touchLantern = (id: number, [x, y, z]: Float32Array) => {
      const now = flares.get(id);
      flares.set(id, { heat: 0, lift: 0, speed: 0, ...now, born: clock });
      // Quick touches of the same one would pile up its sparks
      if (calm || (now && clock - now.born < 0.5)) return;
      if (sparks.length === MAX_SPARKS) sparks.shift();
      sparks.push({ x, y, z, born: clock });
    };
    const burn = (dt: number) => {
      flares.forEach((one, id) => {
        const age = clock - one.born;
        if (age > FLARE_LIFE) return flares.delete(id);
        one.heat += (flame(age) - one.heat) * Math.min(1, dt * 22);
        if (calm) return;
        // Warm air carries it up, and it sinks back as it cools
        one.speed += (one.heat * 1.5 - one.lift * 2.2 - one.speed * 2.6) * dt;
        one.lift += one.speed * dt;
      });
      while (sparks.length && clock - sparks[0].born > SPARKS_LIFE) sparks.shift();
    };
    const lampsOf = (tower: number): [number, number] => {
      const age = clock - wokenAt[tower];
      return [
        Math.min(6, age / WAKE.storey),
        1 - ease(WAKE.stay, WAKE.stay + WAKE.dim, age),
      ];
    };
    /** Where the moon is now: x, y, radius. */
    let moonNow = [0, 0, 0];

    /** While the moon is near, lanterns pass around it and not over its guests. */
    const moonSides = new Map<number, number>();
    const aroundMoon = (id: number, x: number, y: number, z: number) => {
      if (moonNear === 0) return x;
      const dy = y - moonNow[1];
      // The guests' names are written along its lower edge
      const names = (30 / height) * ease(0, 1, -dy / moonNow[2]);
      const reachY = moonNow[2] + z + 0.006 + names;
      if (Math.abs(dy) >= reachY) return x;
      // Each keeps to the side it was on
      if (!moonSides.has(id)) moonSides.set(id, x < moonNow[0] ? -1 : 1);
      const side = moonSides.get(id)!;
      const gap = Math.sqrt(reachY * reachY - dy * dy);
      const reach = gap + 0.12;
      const off = Math.max(0, side * (x - moonNow[0]));
      if (off >= reach) return x;
      const edge = width / height / 2 - 0.7 * z;
      const aside = moonNow[0] + side * (gap + off * (1 - gap / reach));
      const moved = x + (aside - x) * ease(0, 0.5, moonNear);
      return Math.max(-edge, Math.min(edge, moved));
    };

    const placeReleased = () => {
      const halfWidth = width / height / 2;
      const sky = 1 - waterline;
      const small = Math.min(1, 0.64 + halfWidth * 0.45);
      slots.forEach((one, i) => {
        if (!one) return releasedAt.fill(0, i * 4, i * 4 + 4);
        const age = clock - one.born;
        const q = Math.max(0, (age - 0.9) / (RELEASED_LIFE - 0.9));
        // It lifts off gently, and slows as it gets far away
        const lift = 1 - Math.pow(1 - Math.min(1, (1.03 * q * q) / (q + 0.03)), 1.25);
        const g = one.from * (1 - ease(0, 0.62, q));
        // A near one is large, and the wind carries it off over the lake. A phone shows
        // little of the near water, and all of them would start out small there
        const base = width < 640 ? 0.044 : 0.021;
        const near = (base + 0.075 * one.from) * small * (0.92 + 0.16 * chance(one.seed));
        const z = near + ((headlineRef ? 0.026 : 0.033) * small - near) * ease(0, 1, lift);
        const top = sky * (0.6 + 0.27 * chance(one.seed + 7));
        const y = -g + z * 0.93 + lift * top;
        // It passes behind the letters at full strength: dimmed, it is a brown ghost
        const light =
          ease(0, 1.1, age) *
          (1 - ease(RELEASED_LIFE - FADE, RELEASED_LIFE, age)) *
          (one.leaving === null ? 1 : 1 - ease(0, FADE, clock - one.leaving));
        const flicker =
          1 +
          Math.sin(clock * (1.7 + chance(one.seed + 9)) + one.seed * 7) * 0.05 +
          Math.sin(clock * (5.1 + chance(one.seed + 3)) + one.seed * 3) * 0.025;
        // The section may have become narrower
        const edge = Math.max(0, halfWidth - z * 0.9);
        one.x = Math.max(-edge, Math.min(edge, one.x));
        const x = one.x + Math.sin(clock * 0.35 + one.seed * 2.4) * z * 0.12 * Math.min(1, q * 8);
        releasedAt.set(
          [
            aroundMoon(one.seed, x, y, z),
            y + z * liftOf(one.seed),
            z,
            light * flicker * heatOf(one.seed),
          ],
          i * 4
        );
        afloat[i] = g;
        if (age > RELEASED_LIFE || (one.leaving !== null && clock > one.leaving + FADE))
          slots[i] = null;
      });
    };

    /** The wind parts the released from everything else that shines. */
    const steer = (dt: number) => {
      slots.forEach((one, i) => {
        if (!one) return;
        const [x, y, z] = releasedAt.subarray(i * 4, i * 4 + 3);
        let push = 0;
        const part = (ox: number, oy: number, oz: number) => {
          const room = 0.85 * (z + oz) + 0.012;
          const reach = 1.1 * (z + oz) + 0.05;
          const dx = x - ox;
          const dy = Math.abs(y - oy);
          if (dy < reach && Math.abs(dx) < room)
            push += (dx < 0 ? -1 : 1) * (1 - Math.abs(dx) / room) * (1 - dy / reach);
        };
        for (let n = 0; n < MAX_LANTERNS; n++)
          if (positions[n * 4 + 3] > 0.05)
            part(positions[n * 4], positions[n * 4 + 1], positions[n * 4 + 2]);
        for (let n = 0; n < MAX_RELEASED; n++)
          if (n !== i && slots[n])
            part(releasedAt[n * 4], releasedAt[n * 4 + 1], releasedAt[n * 4 + 2]);
        if (moonNow[2] > 0 && moonNear === 0) part(moonNow[0], moonNow[1], moonNow[2]);
        for (const [tx, ty, tall] of landmarks) part(tx, ty, tall);
        const breeze = one.breeze * 0.006;
        // A lantern goes up, not along: the wind leans its path, a little more to part
        // two of them. Near the water it hardly rises yet, and would slide off sideways
        const rising =
          one.height === null ? 0 : Math.max(0, (y - one.height) / dt);
        one.height = y;
        const lean = (wanted: number, most: number) =>
          Math.max(-most, Math.min(most, wanted));
        let wanted = lean(push * 0.08, 0.004 + 1.5 * rising) + breeze;
        // The closing words and links stand in the middle: it leans away from them, and
        // passes behind them if it was let go right below
        const words = headlineRef ? 0 : (width < 640 ? 125 : 270) / height + 0.7 * z;
        const inside = words - Math.abs(x);
        if (inside > 0)
          wanted +=
            (x < 0 ? -1 : 1) * lean(0.012 + inside, 0.3 * rising);
        one.speed += (wanted - one.speed) * Math.min(1, dt * 1.6);
        one.x += one.speed * dt;
      });
    };

    /** The moon from far away (0) to near (1): x, y, radius. */
    const moonWhen = (closer: number): [number, number, number] => {
      const halfWidth = width / height / 2;
      const [x, y, rest] = moonAt(halfWidth, 1 - waterline);
      // The closing lake has none: its words stand in the middle of the sky
      if (!MOON || !headlineRef) return [x, y, 0];
      // It fits between the menu and the name, with some air left where the sky is low
      const menu = 1 - waterline - 52 / height;
      const share = width < 640 ? 1 : 0.85;
      const large = share * Math.min(0.145, halfWidth * 0.56, (menu - nameTop - 0.02) / 2);
      const down = Math.max(0.014, y + large - menu);
      return [x, y - down * closer, rest * Math.pow(large / rest, closer)];
    };

    /** Moves everything a visitor has started on by dt seconds. */
    const advance = (dt: number) => {
      steer(dt);
      burn(dt);
      const open = moonWanted && moonReady;
      moonNear = Math.max(0, Math.min(1, moonNear + (open ? dt / (calm ? 1.4 : 1.9) : guests < 0.4 ? -dt / 2.4 : 0)));
      guests = Math.max(0, Math.min(1, guests + (open ? (moonNear > 0.5 ? dt / 1.3 : 0) : -dt / 1.1)));
      if (guests === 1) {
        visitLeft -= dt;
        if (visitLeft <= 0) moonWanted = false;
      }
      // Their names come with them, once the moon has all but stopped
      const inView = open && moonNear > 0.9;
      if (inView !== visiting) {
        visiting = inView;
        const [x, y, radius] = moonWhen(1);
        onVisit?.(
          inView
            ? { x: x * height, y: (1 - waterline - y) * height, radius: radius * height }
            : null
        );
      }
      const glows = overMoon || opening || (open && guests < 1);
      warmth = Math.max(0, Math.min(1, warmth + (glows ? dt / 0.35 : -dt / 0.6)));
    };

    const placeMoon = () => {
      const closer = ease(0, 1, moonNear);
      if (moonNear === 0) moonSides.clear();
      moonNow = moonWhen(closer);
      // With reduced motion it does not grow: it fades out, and in again at its new size
      const drawn = calm ? Math.round(moonNear) : closer;
      gl.uniform4f(uMoon, ...moonWhen(drawn), moonWhen(0)[2] * (1 + 0.5 * drawn));
      gl.uniform1f(uMoonlight, calm ? ease(0, 0.9, Math.abs(1 - 2 * moonNear)) : 1);
      gl.uniform1f(uVisit, guests);
      // Its pearl passes into the pearl of the visit, without turning white in between
      gl.uniform1f(uWarmth, ease(0, 1, warmth) * (1 - 0.5 * drawn) * (1 - guests));
    };

    const placeStray = () => {
      const age = clock - strayBorn;
      if (!moonNow[2] || age < 0) {
        gl.uniform4f(uStray, 0, 0, 0, 0);
        return;
      }
      const halfWidth = width / height / 2;
      const [x, y, radius] = moonAt(halfWidth, 1 - waterline);
      const t = Math.min(1, age / STRAY.fall);
      const aside = (chance(strays + 3) - 0.5) * Math.min(0.3, halfWidth * 0.7);
      const depth = waterline * (0.16 + 0.16 * chance(strays + 11));
      // It hangs back at first, sinks from side to side, and touches down gently
      const last = Math.max(0, (t - 0.8) / 0.2);
      const way = (t - 0.07 * last * last) / 0.93;
      const sunk = ((way * way) / (way + 0.12)) * 1.12;
      const from = y - radius * 0.3;
      // Afloat, it is carried on a little, turning slower and slower
      const carried = 1 - Math.exp(-Math.max(0, age - STRAY.fall) / 1.8);
      const px =
        x +
        aside * sunk +
        Math.sin(t * 13) * 0.016 * Math.min(1, t * 5) * (1 - 0.6 * t) +
        Math.sign(aside) * 0.012 * carried;
      const py = from - (from + depth) * sunk;
      const turn = 2 + strays + 9 * (t - Math.pow(t, 4) / 5) + 0.5 * carried;
      const light =
        ease(0, 1.2, age) * (1 - ease(STRAY.fall + 1.6, STRAY.fall + STRAY.rest, age));
      gl.uniform4f(uStray, px, py, turn, light);
      gl.uniform2f(uSettled, ease(STRAY.fall - 0.7, STRAY.fall + 0.25, age), -depth);
      if (t === 1 && !strayLanded) {
        strayLanded = true;
        ring(px, -py, 0.5);
      }
      if (age > STRAY.fall + STRAY.rest) {
        strays++;
        strayLanded = false;
        strayBorn = moonFound ? Infinity : strayBorn + STRAY.every;
      }
    };

    const paint = () => {
      placeMoon();
      const halfWidth = width / height / 2;
      const sky = 1 - waterline;
      const phone = width < 640;
      const narrow = headlineRef ? (phone ? PHONE_FLIGHTS : TABLET_FLIGHTS) : CLOSING_FLIGHTS;
      const flights = width < 1200 ? narrow : FLIGHTS;
      // The closing lake is lower, and its lanterns would come out smaller than the hero's
      const small = Math.min(1, 0.64 + halfWidth * 0.45) * (headlineRef ? 1 : 1.3);
      let i = 0;
      flights.forEach(({ period, size, vary, climb, paths }, flight) => {
        paths.forEach(([from, to, start], n) => {
          const seed = flight * 20 + n + 1;
          const rise = ((clock * PACE) / period + start) % 1;
          const grown = size[0] + (size[1] - size[0]) * Math.pow(rise, 0.75);
          const z = grown * small * (1 - vary + 2 * vary * chance(seed + 40));
          const y = 0.012 + z + rise * ((sky - 0.14) * climb - z);
          const lane = from + (to - from) * ease(0.2, 0.95, rise);
          let x =
            lane * halfWidth + Math.sin(clock * PACE * SWAY + seed * 2.4) * z * 0.35;
          // In front of a tower a lantern looks stuck to it: the lanes part around
          // one, each lantern keeping to the side it set out on
          for (const tower of towers) {
            const reach = Math.min(0.14, halfWidth - Math.abs(tower.x) - 0.012);
            const gap = Math.min(reach, tower.half + 0.7 * z + 0.004);
            const side = from * halfWidth < tower.x ? -1 : 1;
            const off = Math.max(0, side * (x - tower.x));
            if (off < reach) x = tower.x + side * (gap + off * (1 - gap / reach));
          }
          const fade = (FADE * PACE) / period;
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
          positions.set(
            [aroundMoon(i, x, y, z), y + z * liftOf(i), z, light * flicker * heatOf(i)],
            i * 4
          );
          i++;
        });
      });
      positions.fill(0, i * 4);
      placeReleased();
      placeStray();
      ringsAt.fill(0);
      drops.forEach(({ x, depth, born, strength }, n) =>
        ringsAt.set([x, depth, clock - born, strength], n * 4)
      );
      sparksAt.fill(0);
      sparks.forEach(({ x, y, z, born }, n) => sparksAt.set([x, y, z, clock - born], n * 4));
      gl.uniform4fv(uSparks, sparksAt);
      gl.uniform1f(uSparking, sparks.length);
      gl.uniform4fv(uReleased, releasedAt);
      gl.uniform1fv(uAfloat, afloat);
      gl.uniform4fv(uRings, ringsAt);
      gl.uniform2f(uTouched, slots.some(Boolean) ? 1 : 0, drops.length);
      gl.uniform2f(uPagodaLamps, ...lampsOf(0));
      gl.uniform2f(uPavilionLamps, ...lampsOf(1));
      gl.uniform1f(uTime, clock);
      gl.uniform4fv(uLanterns, positions);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const loop = (now: number) => {
      rafId = 0;
      if (disposed || pausedRef.current || !onScreen || document.hidden) return;
      if (now - last >= FRAME_MS - 2) {
        const dt = Math.min(0.1, (now - last) / 1000);
        clock += dt;
        last = now;
        while (drops.length && clock - drops[0].born > 4.5) drops.shift();
        advance(dt);
        releaseOwn();
        paint();
      }
      rafId = requestAnimationFrame(loop);
    };
    const wake = () => {
      if (!rafId) rafId = requestAnimationFrame(loop);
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

    /** Puts a picture into a texture unit; its sides are powers of two, for mipmaps. */
    const show = (source: string, unit: number) =>
      new Promise<void>((resolve, reject) => {
        const picture = new Image();
        picture.onerror = reject;
        picture.onload = () => {
          if (disposed) return;
          gl.activeTexture(unit);
          // Colours next to a clear edge must not bleed into it
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
          gl.texImage2D(
            gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture
          );
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(
            gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR
          );
          gl.activeTexture(gl.TEXTURE0);
          resolve();
        };
        picture.src = source;
      });
    if (MOON && headlineRef) show(MOON_PICTURE, gl.TEXTURE1).then(wake, () => {});

    let nearMoon: Promise<void> | null = null;
    let failedAt = -Infinity;
    const fetchNearMoon = () => {
      nearMoon ??= Promise.all([
        show(NEAR_MOON_PICTURE, gl.TEXTURE1),
        show(GUESTS_PICTURE, gl.TEXTURE2),
      ]).then(
        () => {
          moonReady = true;
        },
        () => {
          nearMoon = null;
          failedAt = performance.now();
        }
      );
      return nearMoon;
    };
    const lookAtMoon = (wanted: boolean) => {
      moonWanted = wanted && moonReady;
      if (moonWanted) {
        moonFound = true;
        // One that is already falling may finish
        if (clock < strayBorn) strayBorn = Infinity;
      }
      visitLeft = VISIT;
      wake();
    };
    // A finger gives no warning before it touches, so there the pictures come early
    const early =
      touchOnly && headlineRef ? setTimeout(() => !disposed && fetchNearMoon(), 4000) : undefined;
    const touchMoon = async () => {
      if (moonReady) return lookAtMoon(!moonWanted);
      // It glows at once, since a finger could not make it glow before
      opening = true;
      // A second touch while the pictures load still means the same
      await fetchNearMoon();
      // It may have joined a failing load that the pointer had started
      if (!moonReady) await fetchNearMoon();
      opening = false;
      if (!disposed && !moonWanted) lookAtMoon(true);
    };

    const ring = (x: number, depth: number, strength: number) => {
      if (drops.length === MAX_RINGS) drops.shift();
      drops.push({ x, depth, born: clock, strength });
    };

    /** One at a time from the same place. */
    const taken = (x: number, depth: number) =>
      slots.some(
        (one, i) =>
          one &&
          Math.abs(releasedAt[i * 4] - x) < 1.6 * releasedAt[i * 4 + 2] &&
          Math.abs(releasedAt[i * 4 + 1] + depth) < 2.6 * releasedAt[i * 4 + 2]
      );
    const release = (x: number, depth: number) => {
      const oldest = (some: Released[]) =>
        some.reduce((a, b) => (b.born < a.born ? b : a));
      const all = slots.filter((one) => one !== null);
      const up = all.filter((one) => one.leaving === null && !one.own);
      if (up.length >= (width < 640 ? 5 : 10)) {
        oldest(up).leaving = clock;
      }
      // With no place left, the one that is nearly out makes room at once
      let slot = slots.indexOf(null);
      if (slot < 0) slot = slots.indexOf(oldest(all));
      const seed = 200 + releases++;
      slots[slot] = {
        born: clock,
        leaving: null,
        x,
        speed: 0,
        height: null,
        from: depth,
        seed,
        breeze: chance(seed + 5) - 0.5,
      };
      wake();
    };
    let ownNext = -OWN_BEFORE;
    const releaseOwn = () => {
      if (!headlineRef || width < 640 || clock < ownNext) return;
      const tablet = width < 1200;
      const own = tablet ? OWN.tablet : OWN.desktop;
      const every = CYCLE / own.length;
      const turn = Math.round((ownNext + OWN_BEFORE) / every);
      const n = turn % own.length;
      const [aside, depth, breeze] = own[n];
      const halfWidth = width / height / 2;
      const room = halfWidth - nameHalf;
      // In a wide but tall window the name leaves only one lane at its side
      if (!tablet && room < 0.26) return;
      const slot = slots.indexOf(null);
      // With every place taken by visitors, this one is left out
      if (slot >= 0)
        slots[slot] = {
          born: ownNext,
          leaving: null,
          x: (n % 2 ? 1 : -1) * (tablet ? halfWidth * aside : nameHalf + room * aside),
          speed: 0,
          height: null,
          from: waterline * depth,
          seed: 100 + n,
          breeze,
          own: true,
        };
      ownNext = (turn + 1) * every - OWN_BEFORE;
    };
    /** For the button: to one side of the words and then the other, in a free place. */
    let presses = 0;
    const releaseAside = () => {
      const halfWidth = width / height / 2;
      let x = 0;
      let depth = 0;
      for (let n = 0; n < 12; n++) {
        const side = (presses + (n >> 2)) % 2 ? 1 : -1;
        const seed = presses * 13 + n;
        x = side * halfWidth * (0.48 + 0.4 * chance(seed + 300));
        depth = waterline * (0.25 + 0.5 * chance(seed + 340));
        if (!taken(x, depth)) break;
      }
      presses++;
      ring(x, depth, 1);
      release(x, depth);
    };

    // The canvas lies under the text, so the section listens in its place
    const spotOf = (event: MouseEvent) => {
      const box = host.getBoundingClientRect();
      const x = (event.clientX - box.left - box.width / 2) / box.height;
      const y = 1 - (event.clientY - box.top) / box.height - waterline;
      const target = event.target as Element | null;
      const link = Boolean(target?.closest("a, button"));
      const reach = Math.max(moonNow[2] * 1.1, 24 / box.height);
      // The lantern under the pointer, if any: a finger needs some room around it
      let lantern: number | null = null;
      let lanternAt: Float32Array | null = null;
      let closest = Infinity;
      const near = (id: number, at: Float32Array) => {
        const [lx, ly, lz, light] = at;
        const away = Math.hypot(x - lx, y - ly);
        if (light < 0.35 || away > Math.max(lz * 1.1, 22 / box.height) || away > closest) return;
        lantern = id;
        lanternAt = at;
        closest = away;
      };
      if (!link) {
        for (let n = 0; n < MAX_LANTERNS; n++) near(n, positions.subarray(n * 4, n * 4 + 4));
        slots.forEach((one, n) => one && near(one.seed, releasedAt.subarray(n * 4, n * 4 + 4)));
      }
      const tower = link
        ? -1
        : landmarks.findIndex(
            ([tx, ty, tall]) =>
              Math.abs(x - tx) < Math.max(tall * 0.7, 22 / box.height) && Math.abs(y - ty) < tall
          );
      return {
        x,
        depth: -y,
        lantern: lantern as number | null,
        lanternAt: lanternAt as Float32Array | null,
        tower,
        onWater: !link && y < -0.012,
        onMoon:
          !link && moonNow[2] > 0 && Math.hypot(x - moonNow[0], y - moonNow[1]) < reach,
      };
    };
    const onClick = (event: MouseEvent) => {
      // Marking the text is not a touch
      if (window.getSelection()?.isCollapsed === false) return;
      const spot = spotOf(event);
      if (spot.onMoon) touchMoon();
      else if (spot.lantern !== null) touchLantern(spot.lantern, spot.lanternAt!);
      else if (spot.tower >= 0) {
        // Still awake, it does not start again from the ground
        const awake = clock - wokenAt[spot.tower] < WAKE.stay + WAKE.dim;
        wokenAt[spot.tower] = awake ? clock - 6 * WAKE.storey : clock;
      } else if (spot.onWater) {
        const depth = Math.min(spot.depth, waterline * 0.94);
        // On a phone the rings are small, and need more of a push to be seen
        ring(spot.x, depth, width < 640 ? 1.8 : 1);
        if (!taken(spot.x, depth)) release(spot.x, depth);
      }
    };
    const onMouseDown = (event: MouseEvent) => {
      // Quick touches of the water would mark the nearest words
      const words = (event.target as Element | null)?.closest("p, h1, a, button");
      if (event.detail > 1 && !words) event.preventDefault();
    };
    const onPointerLeave = () => {
      overMoon = false;
    };
    let trail = { x: 0, depth: 0, clock: -1 };
    const onPointerMove = (event: PointerEvent) => {
      const spot = spotOf(event);
      host.style.cursor = 
        spot.onMoon || spot.onWater || spot.lantern !== null || spot.tower >= 0
          ? "pointer"
          : "";
      // A finger does not hover, and would leave the moon lit
      overMoon = spot.onMoon && event.pointerType !== "touch";
      if (spot.onMoon && performance.now() - failedAt > 10000) fetchNearMoon();
      if (!spot.onWater) return;
      // The hand trails in the water: a small ring for every stretch it covers
      const moved = Math.hypot(spot.x - trail.x, (spot.depth - trail.depth) * 2.5);
      const waited = clock - trail.clock;
      if (moved < 0.07 || waited < 0.16) return;
      trail = { x: spot.x, depth: spot.depth, clock };
      ring(spot.x, spot.depth, Math.min(0.75, 0.38 + (moved / Math.max(waited, 0.16)) * 0.2));
    };
    host.addEventListener("click", onClick);
    host.addEventListener("mousedown", onMouseDown);
    host.addEventListener("pointermove", onPointerMove, { passive: true });
    host.addEventListener("pointerleave", onPointerLeave);
    onReady?.({ release: releaseAside, touchMoon });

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
      } else if (room > 0.215) {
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
      landmarks = [pagoda, pavilion]
        .filter(([, , tall]) => tall > 0)
        .map(([x, foot, tall]) => [x, foot + tall / 2, tall * 0.6]);
      gl.uniform1f(uSpan, Math.max(1, Math.min(2.4, (1.1 * height) / width)));
      paint();
      canvas.style.opacity = "1";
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
      onReady?.(null);
      onVisit?.(null);
      clearTimeout(early);
      host.removeEventListener("click", onClick);
      host.removeEventListener("mousedown", onMouseDown);
      host.removeEventListener("pointermove", onPointerMove);
      host.removeEventListener("pointerleave", onPointerLeave);
      host.style.cursor = "";
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      screenObserver.disconnect();
      document.removeEventListener("visibilitychange", wake);
      document.fonts.removeEventListener("loadingdone", measure);
    };
  }, [lake, shore, headlineRef, onReady, onVisit]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none opacity-0 transition-opacity duration-500"
    />
  );
}
