"use client";

import React, { useEffect, useRef, useState } from "react";

const MAX_LANTERNS = 6;
/** Lanterns that visitors have let go, and rings on the water. */
const MAX_RELEASED = 14;
const MAX_ALL = MAX_LANTERNS + MAX_RELEASED;
const MAX_RINGS = 12;
/** Touched lanterns whose sparks are drawn at once. */
const MAX_SPARKS = 3;
/** Petals that Chang'e and the rabbit leave behind: all of one flight, since each takes its time to the water. */
const MAX_SHED = 32;

const VERTEX = `
attribute vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }
`;

/** The outline of the farthest mountains. The swarm of distant lanterns rises from behind it. */
const RIDGE = `
float hash1(float n) {
  n = fract(n * 0.1031);
  n *= n + 33.33;
  return fract(2.0 * n * n);
}
float noise1(float x) {
  float i = floor(x), f = fract(x);
  return mix(hash1(i), hash1(i + 1.0), f * f * (3.0 - 2.0 * f));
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
float farRange(float x) {
  return 0.035 + 0.11 * smoothstep(0.05, 0.95, abs(x - 0.13)) + 0.125 * crest(x * 1.9 + 3.7);
}
`;

/**
 * The swarm: lanterns so far off that they shrink from small ones to mere specks. Each is
 * one point, drawn into a picture of the sky that farScene lays between the air and the
 * mountains. So they cost next to nothing, come up from behind the ridge, pass behind
 * every other lantern, and the water mirrors them with the hills.
 */
const SWARM_VERTEX = `
precision highp float;
attribute vec4 drift; // lane from -1 to 1, how far away from 0 to 1, start, and how high it gets
uniform vec2 size;
uniform float shore;
uniform float time;
uniform float eye;
uniform float span;
uniform vec3 moon;
uniform vec3 moonRest;
uniform float words; // half the width that is kept clear for the closing words
uniform vec2 name; // half its width and its top: none comes up right behind the letters
uniform vec3 poke; // where a visitor touched the sky, and how hot those around it burn
varying vec4 look; // half height in pixels, light, distance, whim
varying float gone; // how far it has faded
varying float hot;
${RIDGE}
void main() {
  float far = drift.y, sky = 1.0 - shore, halfWidth = 0.5 * size.x / size.y;
  float whim = hash1(drift.z * 977.0 + drift.x * 131.0);
  float small = min(1.0, 0.64 + halfWidth * 0.45);
  // The farther, the slower
  float pace = 1.0 / (97.5 * (1.0 + 1.3 * far));
  float rise = fract(time * pace + drift.z);
  float z = 0.0260 * pow(0.062, far) * small * mix(0.42, 1.0, rise);
  // The farthest gather over the pass, where the valley opens
  // The wind leans their paths a little, each stretch of the sky in its own way
  float stream = 8.2 * drift.x + 2.4 * rise * (1.0 - 0.5 * far) + 1.3;
  float aside = clamp(drift.x + 0.045 * sin(stream), -1.0, 1.0);
  float lane = aside * mix(1.0, 0.40 + 0.60 * abs(aside), far);
  float x = mix(0.0, 0.13 / span, far) + lane * mix(halfWidth * 0.97, min(halfWidth * 0.97, 0.80), far);
  // Beside the closing words they keep to the sides
  x = sign(x) * (words + abs(x) * (1.0 - words / halfWidth));
  float foot = farRange(x * span);
  float climb = mix(sky * 0.70, 0.12, pow(far, 0.75)) * mix(0.35, 1.0, drift.w);
  // One whose way leads to the moon goes out below it
  float under = moonRest.y - moonRest.z - 0.055 - foot;
  climb = mix(climb, min(climb, under), 1.0 - smoothstep(0.055, 0.085, abs(x - moonRest.x)));
  // Each comes a little closer as it rises, so it seems to gather way
  float y = foot - 1.6 * z + climb * pow(rise, 1.08);
  x += sin(time * 0.19 + whim * 40.0) * z * 0.5 - eye * 0.011 * (z / 0.0260);
  float left = (1.0 - rise) / pace;
  // They fly on until they are small, and only then fade: a larger one fading hangs there as a ghost
  float fade = smoothstep(0.0, 5.0, left);
  float light = smoothstep(0.0, 1.5, rise / pace);
  light *= max(smoothstep(0.004, 0.022, y - z - name.y), smoothstep(0.0, 0.02, abs(x) - name.x - z));
  // They leave the moon free
  light *= smoothstep(0.0, 0.010, length(vec2(x, y) - moon.xy) - moon.z - z - 0.026);
  // Going out, it dwindles to a spark. Fading at its full size, it hung there as a brown ghost
  z *= mix(0.20, 1.0, light);
  light = smoothstep(0.0, 0.30, light);
  z *= mix(0.28, 1.0, smoothstep(0.0, 13.0, left));
  light *= 1.0 + 0.07 * sin(time * (1.7 + whim) + whim * 50.0) + 0.04 * sin(time * (4.9 + whim) + whim * 90.0);
  hot = poke.z * (1.0 - smoothstep(0.030, 0.075, length(vec2(x, y) - poke.xy)));
  z *= 1.0 + 0.12 * hot;
  light *= 1.0 + 0.45 * hot;
  float tall = z * size.y;
  look = vec4(tall, light, far, whim);
  gone = 1.0 - fade;
  gl_Position = vec4(x / halfWidth, 2.0 * y / sky - 1.0, 0.0, 1.0);
  gl_PointSize = 2.0 * (tall * 1.7 + 2.5);
}
`;
const SWARM_FRAGMENT = `
precision highp float;
varying vec4 look;
varying float gone;
varying float hot;
void main() {
  float tall = max(look.x, 1.05), far = look.z;
  vec2 q = (gl_PointCoord - 0.5) * vec2(2.0, -2.0) * (look.x * 1.7 + 2.5) / tall;
  // Each leans a little in the wind
  float lean = 0.34 * (look.w - 0.5);
  q = vec2(q.x + q.y * lean, q.y - q.x * lean);
  float edge = 0.06 + 0.95 / tall;
  float up = clamp(q.y * 0.5 + 0.5, 0.0, 1.0);
  // The same six-sided paper as the near ones, as much of it as can be seen from here
  float turn = (look.w - 0.5) * 0.9;
  float wide = (0.600 + 0.147 * q.y - 0.10 * q.y * q.y) * 1.06;
  float roof = 0.93 - 0.30 * abs(q.x - 0.12 * turn) * smoothstep(0.0, 0.5, abs(q.x - 0.12 * turn));
  float body = (1.0 - smoothstep(wide - edge, wide + edge, abs(q.x)))
    * (1.0 - smoothstep(roof - edge, roof + edge, q.y)) * smoothstep(-0.95 - edge, -0.95 + edge, q.y);
  // The smallest are only a soft dot of light
  float dot_ = exp(-dot(q * vec2(1.25, 0.95), q * vec2(1.25, 0.95)) * 1.1);
  float shaped = smoothstep(2.0, 5.0, tall);
  body = mix(dot_, body, shaped);
  // Pale at the flame, orange above it, red at the crown
  float u = q.x / max(wide, 0.2), flame = q.y + 0.62;
  float lit = exp(-(u * u * 0.40 + flame * flame * 0.85));
  vec3 crown = mix(vec3(0.80, 0.265, 0.085), vec3(0.80, 0.220, 0.068), far);
  vec3 warm = mix(vec3(1.0, 0.50, 0.15), vec3(1.0, 0.44, 0.13), far);
  vec3 heart = mix(vec3(1.0, 0.86, 0.52), vec3(1.0, 0.74, 0.38), far);
  vec3 paper = mix(crown, warm, smoothstep(0.05, 0.62, lit));
  paper = mix(paper, heart, smoothstep(0.48, 0.96, lit));
  // The paper turns away at the sides, or it is a cut-out
  paper *= 1.0 - 0.26 * u * u * smoothstep(3.0, 8.0, tall);
  // Panels, the hoop and the flame come into view on the nearest of them
  float fine = smoothstep(9.0, 20.0, tall);
  float panel = u * 1.5 + turn;
  float seam = (fract(panel + 0.5) - 0.5) / 1.5 / (0.05 + 0.5 / tall);
  paper *= 1.0 - fine * 0.07 * exp(-seam * seam);
  paper *= 1.0 - fine * 0.13 * step(0.5, fract(floor(panel + 100.5) * 0.5)) * (1.0 - lit);
  float hoop = (q.y + 0.80 - 0.05 * u * u) / (0.030 + 0.6 / tall);
  paper *= 1.0 - fine * vec3(0.30, 0.40, 0.46) * exp(-hoop * hoop);
  vec2 fire = vec2(q.x, q.y + 0.62) / 0.17;
  paper += (0.18 + fine * 0.30 + 0.5 * hot) * vec3(0.55, 0.52, 0.38) * exp(-dot(fire, fire));
  paper = mix(mix(warm, heart, 0.60), paper, shaped);
  // The air takes the light of the far ones, and a speck smaller than a pixel is fainter still
  float strength = look.y * mix(1.0, 0.86, far) * mix(0.80, 1.0, fract(look.w * 7.3)) * min(1.0, look.x / 1.05);
  // A breath of light close around each, from the flame: it makes a lamp of an orange shape
  vec2 halo = q + vec2(0.0, 0.25);
  vec3 glow = vec3(1.0, 0.42, 0.13) * 0.20 * exp(-dot(halo, halo) * 1.15) * strength;
  // Fading, it lets the sky through sooner than its own light goes. The other way round it is brown
  float left = 1.0 - gone;
  gl_FragColor = vec4((paper * body * strength + glow) * left, body * strength * left * left);
}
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
uniform vec4 lanterns[${MAX_ALL}]; // x, y, half height, brightness; from MAX_LANTERNS on those let go by a visitor
uniform float air[${MAX_ALL}]; // how far away each one is: 0 is near, 1 is across the lake, less than 0 right before us
uniform float afloat[${MAX_RELEASED}]; // how far this side of the far shore each one is
uniform vec4 rings[${MAX_RINGS}]; // x, depth, age, strength
uniform vec4 sparks[${MAX_SPARKS}]; // x, y, half height of a touched lantern, seconds since
uniform float sparking; // how many of them
uniform vec2 touched; // whether there are any released lanterns, any rings
uniform sampler2D headline;
uniform sampler2D moonFace;
uniform sampler2D goddess; // Chang'e in layers, and her rabbit: body, scarves, hair, three leaps
uniform vec4 flier; // where she is, half her length, and how steeply she climbs
uniform float flying; // how clearly she is seen
uniform vec3 pose; // where she is in a stroke of her arms, how far the cloth streams, how she bends
uniform vec4 hare; // the rabbit: where it is, half its cell, how it is turned
uniform vec4 leap; // two of its three poses, how far it is from one to the other, and how clearly it is seen
uniform vec3 ember[2]; // the lanterns close to her and to the rabbit, as one light each: x, y, strength
uniform vec4 shed[${MAX_SHED}]; // petals she leaves behind: x, y, turn, light
uniform vec2 shedRest[${MAX_SHED}]; // how flat each lies on the water, and where it meets it
uniform sampler2D painting; // the paper of the lanterns, unrolled
uniform float painted; // how far the ink has come into view
uniform float visit; // how far the moon has lit up for her
uniform float warmth; // the small moon under the pointer
uniform vec4 stray; // a petal from the moon: x, y, turn, strength
uniform vec2 settled; // how flat it lies on the water, and where it meets it
uniform vec4 headlineBox; // left, bottom, width, height
uniform vec4 moon; // x, y, radius, and the width of its glow; no moon at radius 0
uniform float span; // draws the valley closer together on a narrow screen
uniform vec4 pagoda; // x, foot, height, tiers; none at height 0
uniform vec4 pavilion;
uniform vec2 pagodaLamps; // storeys woken by a touch, and how brightly they still burn
uniform vec2 pavilionLamps;
uniform sampler2D swarm; // the distant lanterns, over the sky only
uniform sampler2D shimmer; // the same, small and blurred, for the water
uniform float ceiling; // how far the sky darkens into the page above

const vec3 GROUND = vec3(0.024, 0.039, 0.075);
// Tints everything but the lanterns and the name: a little less red, more blue
const vec3 NIGHT = vec3(0.725, 0.94, 1.33);
// The moon once she has come home: its bright plains and its dark seas
const vec3 PEARL = vec3(0.98, 0.95, 0.87);
const vec3 SEAS = vec3(0.47, 0.50, 0.58);

${RIDGE}
// Small factors on purpose: large ones round differently in neighbouring cells
// and cut hard edges into the water
float hash(vec2 p) {
  vec3 q = fract(p.xyx * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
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

// What farScene leaves for the moon and the stars, which hang behind the clouds: how
// much open sky there is, and how thick the clouds are in it
float clear = 0.0;
float cover = 0.0;

// The body of a cloud: broad banks with round billows on them, creased in between
float billows(vec2 p, float crisp) {
  float broad = 0.62 * noise(p) + 0.17 * abs(2.0 * noise(p * 2.13 + 17.1) - 1.0);
  // Lying slantwise, the finer ones do not line up with the broad ones
  p = vec2(p.x * 0.94 + p.y * 0.22, p.y * 0.94 - p.x * 0.10);
  broad += 0.11 * abs(2.0 * noise(p * 4.6 + 51.7) - 1.0) + 0.05;
  // The finest are lost in the ripples
  if (crisp > 0.0) broad += crisp * (0.065 * noise(p * 10.3 + 9.4) + 0.035 * noise(p * 22.0 + 3.1) - 0.05);
  return broad;
}

// Two decks of cloud under the moon. They lie flat overhead, so they get smaller and
// slower towards the horizon. Thick parts are dark, thin ones and the edges on the
// moon's side let its light through. WEATHER is how heavy they are: the lanterns come first
const float WEATHER = 0.60;
vec3 clouds(vec3 col, vec2 p, float y, float soft) {
  vec3 before = col;
  float lift = 1.0 / (y + 0.40);
  vec2 deck = vec2(p.x * lift, lift * 2.2);
  // The high one: fine long veils
  vec2 h = vec2(deck.x * 1.1 - deck.y * 0.40 - time * 0.003, deck.y * 2.6 + deck.x * 0.35);
  float high = fbm(h + 3.7);
  // The low one: banks, pulled about by the air
  vec2 q = vec2(deck.x * 1.75 - time * 0.009, deck.y * 2.0 + deck.x * 0.20 + 9.0) + (high - 0.5) * vec2(0.9, 0.5);
  float crisp = 1.0 - smoothstep(0.003, 0.008, soft), low = billows(q, crisp);
  vec2 moonward = moon.xy * vec2(span, 1.0) - p;
  float away = length(moonward);
  float lee = low;
  if (soft < 0.004) lee = billows(q + moonward / (away + 0.05) * vec2(0.16, -0.26), 1.0);
  float near = exp(-away * 3.0), hug = exp(-away * 9.0);
  float veil = smoothstep(0.40, 0.80, high);
  // They gather in places, and leave the sky clear in others
  float gather = noise(vec2(q.x * 0.33 + 4.0, q.y * 0.30));
  float thick = low - 0.16 * (1.0 - gather) + 0.045 + 0.06 * near;
  float bank = smoothstep(0.43, 0.58, thick);
  float lit = clamp(0.42 + (low - lee) * 3.2, 0.0, 1.0);
  // Light comes through where a bank is thin
  float thin = bank * (1.0 - smoothstep(0.47, 0.64, thick));

  vec3 silver = (vec3(0.27, 0.30, 0.32) * near + vec3(0.74, 0.74, 0.70) * hug) * smoothstep(0.02, 0.36, y);
  col += veil * (col * 0.30 + silver * 0.16);
  vec3 body = col * mix(0.68, 1.16, lit) + vec3(0.024, 0.026, 0.028) * (0.5 + lit) + silver * (0.06 + 0.70 * lit * lit + 0.62 * thin);
  col = mix(before, mix(col, body, bank * 0.94), WEATHER);
  cover = (1.0 - (1.0 - 0.4 * veil) * (1.0 - bank)) * mix(WEATHER, 1.0, 0.3);
  return col;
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
  // Three ranges open around the valley; each nearer one is darker
  float side = p.x - 0.13;
  float open_ = smoothstep(0.05, 0.95, abs(side));
  // Over the highest crest there is only sky, and nothing of the land has to be worked out
  bool low = p.y < 0.27 + 2.0 * soft;
  float bank = low ? fbm(vec2(p.x * 2.1 - time * 0.010, y * 13.0 + 4.0)) : 0.0;
  float wisp = smoothstep(0.28, 0.70, bank);
  vec3 mist = vec3(0.122, 0.152, 0.193) + vec3(0.110, 0.128, 0.150) * light;

  float far = low ? farRange(p.x) : 0.0;
  float mid = !low ? 0.0 : 0.135 * open_ * open_ - 0.012
    + 0.090 * crest(p.x * 2.3 + 11.2) * smoothstep(0.02, 0.55, abs(side));
  // Their faces take the moonlight; in the water this blurs away with depth
  float toward = clamp((moon.x * span - p.x) * 3.0, -1.0, 1.0);
  float detail = 1.0 - smoothstep(0.002, 0.012, soft);

  float inside = 1.0 - smoothstep(far - soft * 2.0, far + soft * 2.0, p.y);
  if (inside < 1.0) col = clouds(col, p, y, soft);
  clear = 1.0 - inside;
  // The distant lanterns fly below the clouds
  if (soft < 1.1 / size.y) {
    vec4 lit = texture2D(swarm, vec2(p.x / span * size.y / size.x + 0.5, p.y / (1.0 - shore)));
    col = col * (1.0 - lit.a) + lit.rgb / NIGHT;
    clear *= 1.0 - lit.a;
  }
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

// A petal on its way down to the water: x, y, turn, light. rest is how flat it lies there
// already, and where it meets the water
vec3 falling(vec3 col, vec2 p, vec4 one, vec2 rest, float tint) {
  vec2 d = p - one.xy;
  if (one.w <= 0.0 || abs(d.x) > 0.03) return col;
  float lies = rest.x;
  // Its image in the water rises to meet it, and shows only once it is near
  vec2 m = vec2(d.x + 0.0005 * sin(p.y * 500.0 + time * 3.0), 2.0 * rest.y - p.y - one.y);
  float close = 1.0 - smoothstep(0.02, 0.14, one.y - rest.y);
  if (p.y < 0.0 && dot(m, m) < 0.0002)
    col = petal(col, m, 0.0068, 3.0 / size.y, one.z, tint, 0.26 * one.w * close * (1.0 - lies), 0.0);
  // Afloat it is seen from the side, rocks a little, and shades the water under it
  d.y += lies * 0.0007 * sin(time * 1.7 + d.x * 160.0);
  d.y /= mix(1.0, 0.36, lies);
  vec2 under = (d + vec2(0.0, 0.0040)) / 0.0085;
  col *= 1.0 - 0.40 * lies * one.w * exp(-dot(under, under));
  if (dot(d, d) < 0.0002) {
    vec3 lit = petal(col, d, 0.0068, 1.0 / size.y, one.z, tint, 0.88 * one.w, lies);
    col = mix(lit, mix(col, lit, 0.80) * vec3(0.90, 0.92, 1.0), lies);
  }
  return col;
}

// Turns d back around a joint
vec2 bent(vec2 d, vec2 joint, float turn) {
  float c = cos(turn), s = sin(turn);
  d -= joint;
  return joint + vec2(d.x * c + d.y * s, d.y * c - d.x * s);
}
// One layer of the picture; there are four, one above the other
vec4 layer(vec2 d, float row, float blur) {
  // Looked up outside the picture too: leaving early drew a thin line around it, where the
  // graphics card could not tell how small the picture is
  float inside = step(abs(d.x), 1.0) * step(abs(d.y), 0.49);
  return texture2D(goddess, vec2(d.x * 0.5 + 0.5, (3.5 - row + d.y) * 0.25), blur) * inside;
}

// Chang'e on her way to the moon, put together from a painting in layers, so that each
// moves in its own time: she reaches out in slow strokes, her head follows a little later,
// and the skirt, the hair and the scarves trail behind, each lighter one more than the last
vec4 changE(vec2 p, float blur) {
  vec2 d = p - flier.xy;
  float c = cos(flier.w), s = sin(flier.w), beat = pose.x;
  d = vec2(d.x * c + d.y * s, d.y * c - d.x * s) / flier.z;
  // Her whole body bends along her way
  float back = min(d.x - 0.20, 0.0);
  d.y -= pose.z * back * back;
  // The gown reaches farther with the arm
  d.x -= 0.012 * sin(beat) * smoothstep(-0.2, 0.5, d.x);

  // Hem first, then up towards the waist
  float hem = smoothstep(0.02, -0.62, d.x);
  vec2 body = d;
  body.y += pose.y * hem * (0.040 * sin(d.x * 6.5 + time * 2.2) + 0.014 * sin(d.x * 14.0 + d.y * 9.0 + time * 3.6));
  body.x += pose.y * hem * 0.018 * sin(d.y * 10.0 + time * 2.0);
  // The reaching arm, from the shoulder, and its wide sleeve, which comes after it
  float arm = smoothstep(0.34, 0.52, d.x) * (1.0 - smoothstep(0.17, 0.25, d.y) * (1.0 - smoothstep(0.42, 0.50, d.x)));
  float sleeve = arm * smoothstep(0.10, -0.18, d.y);
  body = mix(body, bent(body, vec2(0.33, 0.12), 0.13 * sin(beat) + 0.04), arm);
  body += sleeve * vec2(0.026 * sin(beat - 1.1), 0.010 * sin(beat * 2.0 + d.x * 8.0));
  // Her head
  vec2 neck = vec2(0.29, 0.19);
  float nod = 0.055 * sin(beat - 0.7), head = smoothstep(0.16, 0.25, d.y) * smoothstep(0.04, 0.12, d.x) * (1.0 - smoothstep(0.42, 0.50, d.x));
  body = mix(body, bent(body, neck, nod), head);

  float loose = smoothstep(0.25, -0.12, d.x);
  vec2 hair = bent(d, neck, nod * (1.0 - 0.6 * loose));
  hair.y += pose.y * loose * (0.028 * sin(d.x * 9.0 + time * 2.6) + 0.010 * sin(d.x * 21.0 + d.y * 16.0 + time * 4.1));

  // Two scarves behind her, each in its own rhythm, and one below. They lie in one layer, so
  // it is looked up once for the upper and once for the rest, or they would tear where they meet
  float tail = smoothstep(-0.02, -0.62, d.x);
  float hang = smoothstep(-0.14, -0.04, d.x) * smoothstep(-0.04, -0.40, d.y);
  vec2 upper = d + pose.y * tail * vec2(0.030 * sin(d.y * 8.0 + time * 1.5 + 2.0),
    0.075 * sin(d.x * 7.0 + time * 1.9 + 1.9) + 0.022 * sin(d.x * 15.0 + time * 3.1 + 4.0));
  vec2 lower = d + pose.y * tail * vec2(0.030 * sin(d.y * 8.0 + time * 1.5),
    0.052 * sin(d.x * 6.0 + time * 1.9) + 0.012 * sin(d.x * 13.0 + time * 3.1)) + vec2(hang * 0.050 * sin(d.y * 9.0 + time * 2.0), 0.0);
  vec4 silk = layer(upper, 1.0, blur) * step(0.04 - 0.26 * upper.x, upper.y);
  silk += layer(lower, 1.0, blur) * step(lower.y, 0.04 - 0.26 * lower.x) * (1.0 - silk.a);

  vec4 her = layer(body, 0.0, blur), veil = layer(hair, 2.0, blur);
  her = her * (1.0 - veil.a) + veil;
  her = her * (1.0 - silk.a) + silk;
  return her;
}

// The night is on them: dark away from the moon, silver on the side towards it, and warm
// where they pass a lantern. rim is how much of them faces the open air on the moon's side
vec3 moonlit(vec4 one, vec2 p, float rim, float side, vec3 ember) {
  vec3 lit = one.rgb * mix(vec3(0.56, 0.66, 0.87), vec3(0.93, 0.95, 1.00), side);
  lit += one.a * rim * vec3(0.20, 0.23, 0.27);
  vec2 off = p - ember.xy;
  float fire = ember.z * exp(-dot(off, off) * 130.0);
  lit += one.rgb * vec3(1.00, 0.44, 0.12) * 0.34 * fire;
  // Before the bright disc they are shapes against the light
  float before = smoothstep(1.02, 0.96, length(p - moon.xy) / max(moon.z, 0.0001));
  return mix(lit, one.rgb * vec3(0.30, 0.36, 0.50), before);
}

// The rabbit leaps after her
vec4 rabbit(vec2 p, float blur) {
  vec2 d = p - hare.xy;
  float c = cos(hare.w), s = sin(hare.w);
  d = vec2(d.x * c + d.y * s, d.y * c - d.x * s) / hare.z;
  float inside = step(max(abs(d.x), abs(d.y)), 0.98);
  vec2 at = vec2(d.x * 0.5 + 0.5, 0.1875 + d.y * 0.0625);
  return inside * mix(texture2D(goddess, vec2((leap.x + at.x) * 0.25, at.y), blur),
    texture2D(goddess, vec2((leap.y + at.x) * 0.25, at.y), blur), leap.z);
}

// A full moon from a photograph, with a thin glow, behind the clouds
vec3 moonOver(vec3 col, vec2 p) {
  vec2 q = (p - moon.xy) / max(moon.z, 0.0001);
  float r = length(q);
  float beyond = (r - 1.0) * moon.z / max(moon.w, 0.0001);
  if (moon.z <= 0.0 || beyond > 11.0) return col;
  float window = 1.0 - max(beyond + 1.0, 0.0) / 12.0;
  window *= window;

  // Clouds pass before it, but never hide it, least of all while it is lit up for her
  float wisp = 0.50 * cover * (1.0 - 0.85 * visit);

  // Light hugging the rim, then the wide glow, both caught by the cloud
  float off = max(beyond + 0.04, 0.0);
  vec3 bloom = vec3(0.80, 0.87, 1.0) * 0.13 * exp(-off * 2.6)
    + vec3(0.50, 0.64, 0.92) * 0.070 * exp(-off * 0.70);
  bloom *= mix(vec3(1.0), vec3(1.25, 0.95, 0.60), max(visit, 0.7 * warmth)) * (1.0 + 0.9 * max(warmth, 1.4 * visit)) * window * (0.80 + 0.70 * cover);
  col = 1.0 - (1.0 - col) * (1.0 - bloom);
  float rim = 1.0 / (moon.z * size.y);
  if (r > 1.0 + rim) return col;
  // The disc fills 0.965 of its picture. The bias keeps it crisp at this small size
  vec3 face = texture2D(moonFace, q * 0.965 * 0.5 + 0.5, -0.6).rgb;
  // Under the pointer it takes on a little of the pearl that is to come
  face *= mix(vec3(1.02, 1.0, 0.975), vec3(1.07, 1.02, 0.91), warmth);
  if (visit > 0.0) {
    // The moon turns to pearl with blue-grey seas. Tinted gold, the seas
    // looked like mustard
    float lum = dot(face, vec3(0.333));
    face = mix(face, mix(SEAS, PEARL, smoothstep(0.25, 0.95, lum)), smoothstep(0.0, 0.6, visit));
  }
  face = mix(face, vec3(0.52, 0.60, 0.74), wisp);
  return mix(col, face, 1.0 - smoothstep(1.0 - rim, 1.0 + rim, r));
}

// One field of stars, at most one to a cell. share is how many cells have one
vec3 starfield(vec2 p, float cell_, float share, float bright, float seed) {
  vec2 cell = floor(p / cell_);
  float c = hash(cell * vec2(17.3, 11.9) + seed);
  if (c > share) return vec3(0.0);
  float a = hash(cell * vec2(13.7, 19.1) + seed + 71.0), b = hash(cell * vec2(23.9, 15.3) + seed + 137.0);
  vec2 d = p - (cell + 0.1 + 0.8 * vec2(a, b)) * cell_;
  // Most are barely there; a handful stand out
  float mag = c / share;
  mag = bright * (0.22 + 0.78 * mag * mag * mag * mag);
  float wide = max(0.00080, 0.70 / size.y) * (1.0 + 0.35 * step(0.9, c / share) * bright);
  float light = mag * exp(-dot(d, d) / (wide * wide));
  light *= 0.86 + 0.14 * sin(time * (0.6 + 1.2 * a) + b * 40.0);
  return light * mix(vec3(0.70, 0.83, 1.0), vec3(1.0, 0.90, 0.78), step(0.76, b));
}

// Fine dust and a few brighter ones, thinning out in the haze over the mountains and
// around the moon, and gone behind the clouds
vec3 stars(vec2 p) {
  float seen = smoothstep(0.20, 0.50, p.y) * clear * (1.0 - cover);
  if (moon.z > 0.0) seen *= smoothstep(1.5, 12.0, (length(p - moon.xy) - moon.z) / moon.w + 1.0);
  if (seen <= 0.01) return vec3(0.0);
  // They lie closer together along one wide band across the sky
  float band = (p.y - 0.44 - 0.42 * (p.x + 0.45)) / 0.17;
  band = exp(-band * band);
  return seen * (starfield(p, 0.0137, 0.07 + 0.19 * band, 0.62, 0.0) + starfield(p + 0.013, 0.061, 0.40, 1.5, 300.0));
}

// How far the panel facing q lies from the middle of a six-sided box
float sixSided(vec2 q) {
  q = abs(q);
  return max(q.x, q.x * 0.5 + q.y * 0.8660254);
}

// The paper of a sky lantern: less than 0 inside it. Six panels, a little full with warm
// air, lean outwards as they rise and fold over into a low roof. It has no floor
float paperAt(vec3 p) {
  float r = mix(sixSided(p.xz), length(p.xz), 0.20);
  float side = r - (0.600 + 0.147 * p.y - 0.10 * p.y * p.y), roof = (sqrt(r * r + 0.012) * 0.42 + p.y - 0.92) * 0.9;
  float fold = max(0.16 - abs(side - roof), 0.0) / 0.16;
  return max(side, roof) + fold * fold * 0.04;
}

// Sky lanterns: painted paper on a hoop of bamboo, lit from inside by a small flame.
// They are solid: the sight line is followed to the paper, and through the open bottom to
// the inside of the far wall, so turning, looking up and light on every panel come by themselves
vec3 lantern(vec3 col, vec2 p, vec4 l, float id, float far) {
  vec2 q = (p - l.xy) / l.z;
  float r = dot(q, q), close = step(far, -0.01);
  far = max(far, 0.0);
  if (l.w <= 0.0 || r > 60.0) return col;
  // Glow in the damp air
  // Touched, it burns up to twice as bright, and its light reaches farther
  float blaze = smoothstep(1.10, 1.95, l.w);
  col += l.w * l.w * mix(vec3(1.0, 0.48, 0.17), vec3(1.0, 0.54, 0.15), blaze)
    * (0.026 * (1.0 - 0.6 * far) * exp(-r * (0.110 - 0.045 * blaze)) + mix(0.18, 0.05, far) * exp(-r * 0.75)) * (1.0 - 0.45 * close);
  if (r > 1.8) return col;

  // No two are alike: lean, girth and warmth, and which side of the painting they show
  float a = hash1(id * 3.0 + 1.0), b = hash1(id * 5.0 + 2.0), c = hash1(id * 7.0 + 4.0);
  float hand = mod(id, 2.0) < 0.5 ? -1.0 : 1.0;
  float lean = (a - 0.5) * 0.18 + 0.05 * sin(time * 0.21 + a * 40.0);
  q = vec2(q.x + q.y * lean, q.y - q.x * lean) * vec2(1.10 + 0.04 * c, 1.06);
  float dot_ = 1.0 / (l.z * size.y);
  float edge = 0.6 * dot_ + 0.035 * far;

  if (abs(q.x) > 0.84) return col;
  // The higher it hangs, the more one looks up into it
  float pitch = mix(0.05, 0.40, smoothstep(0.02, 0.56, l.y));
  // It turns slowly all the way round, not quite evenly, and starts at one of the
  // three pictures, in turn: by chance, neighbours showed the same one in step for minutes
  float yaw = hand * (mod(id, 3.0) * 2.0943951 + (c - 0.5) * 0.5 + time * (0.055 + 0.020 * a) + 0.25 * sin(time * 0.11 + a * 40.0)), cs = cos(yaw), sn = sin(yaw);
  // With an edge towards us six panels are narrower: drawn a little wider, none looks too slim
  q.x *= mix(1.0, cos(mod(yaw, 1.0471976) - 0.5235988), 0.6);
  vec3 o = vec3(q.x, q.y * cos(pitch), q.y * sin(pitch)), d = vec3(0.0, sin(pitch), -cos(pitch));
  o = vec3(cs * o.x - sn * o.z, o.y, sn * o.x + cs * o.z);
  d = vec3(-sn * d.z, d.y, cs * d.z);

  // Where the sight line runs deepest inside the paper, or passes it closest
  float from = -1.1, to = 1.1, m = -0.26, n = 0.26;
  float atM = paperAt(o + d * m), atN = paperAt(o + d * n);
  for (int i = 0; i < 12; i++) {
    bool left = atM < atN;
    if (left) { to = n; n = m; atN = atM; m = from + 0.382 * (to - from); }
    else { from = m; m = n; atM = atN; n = from + 0.618 * (to - from); }
    float there = paperAt(o + d * (left ? m : n));
    if (left) atM = there; else atN = there;
  }
  float body = 1.0 - smoothstep(-edge, edge, min(atM, atN));
  if (body <= 0.0) return col;
  // From there, outwards to the near wall and to the far one
  float mid = atM < atN ? m : n;
  vec2 inner = vec2(mid), outer = vec2(mid - 1.1, mid + 1.1);
  for (int i = 0; i < 9; i++) {
    vec2 half_ = 0.5 * (inner + outer);
    if (paperAt(o + d * half_.x) < 0.0) inner.x = half_.x; else outer.x = half_.x;
    if (paperAt(o + d * half_.y) < 0.0) inner.y = half_.y; else outer.y = half_.y;
  }
  vec3 front = o + d * inner.x, back = o + d * inner.y;
  // Below the hem one looks through the opening at the far wall, and below that past it
  float open = 1.0 - smoothstep(-edge, edge, front.y + 0.92);
  body *= mix(1.0, smoothstep(-edge, edge, back.y + 0.92), open);
  if (body <= 0.0) return col;
  vec3 at = open > 0.5 ? back : front;
  // Which way the paper faces. Felt over about a pixel, so the folds stay smooth
  vec2 k = vec2(1.0, -1.0);
  float e = 0.015 + 0.6 * dot_;
  vec3 out_ = normalize(k.xyy * paperAt(at + k.xyy * e) + k.yyx * paperAt(at + k.yyx * e)
    + k.yxy * paperAt(at + k.yxy * e) + k.xxx * paperAt(at + k.xxx * e));

  // Every panel is lit by the flame as it stands to it, and glows most where one looks
  // through the paper straight at the fire
  vec3 fire = vec3(0.0, -0.62 + 0.10 * blaze, 0.0), way = at - fire;
  float away = dot(way, way), past = length((fire - o) - d * dot(fire - o, d));
  float lit = 0.46 * max(dot(out_, way), 0.0) / sqrt(away) / (away * mix(1.3, 0.55, blaze) + 0.40);
  lit += mix(0.31, 0.46, blaze) * exp(-(at.y + 0.7) * mix(0.48, 0.22, blaze)) + 0.34 * exp(-past * past * 2.6);
  // The paper scatters the light, so the lower half of every panel glows, not only the one before the flame
  float level = (at.y + 0.64) * 1.35;
  lit += 0.22 * exp(-level * level);
  float facing = abs(dot(out_, d));
  lit *= 0.54 + 0.46 * facing;
  // Going out, it loses the pale heart first and turns orange, then red
  float alive = min(l.w, 1.0);
  lit *= mix(0.60, 1.0, alive);
  // A flame is taller than wide, with a soft light around it: one round spot was a bulb
  vec3 off = ((fire - o) - d * dot(fire - o, d)) * vec3(1.20, 0.82, 1.20);
  float burn = dot(off, off);
  // The paper is double where two panels are glued together: one thin line from the shoulder
  // down, lost in the light of the flame. As a mere shadow it was a smudge that broke off in the
  // pale part
  float turn = atan(at.x, at.z);
  float seam = (fract(turn / 1.0471976 + 0.5) - 0.5) * 1.0471976 * length(at.xz) / (0.012 + 0.8 * dot_ / max(facing, 0.1));
  float glued = exp(-seam * seam) * min(1.0, 0.03 / dot_) * smoothstep(0.20, 0.60, facing) * (1.0 - 0.7 * far)
    * (1.0 - exp(-burn * 7.0));
  lit *= 1.0 - 0.06 * glued;

  // Paper as a camera sees it: near the flame it burns out to a pale cream,
  // and only the crown and the sides keep their orange
  vec3 deep = mix(vec3(0.66, 0.175, 0.060), vec3(0.70, 0.215, 0.075), b);
  vec3 warm = mix(vec3(0.98, 0.47, 0.170), vec3(1.0, 0.54, 0.220), b);
  vec3 paper = mix(deep, warm, smoothstep(0.06, 0.74, lit));
  paper = mix(paper, mix(vec3(1.0, 0.83, 0.54), vec3(0.99, 0.77, 0.45), close), smoothstep(0.58, 1.30, lit));
  // A plum branch is painted around it, and stands dark against the light. From afar only
  // a breath of it is left. It pales where a panel turns away, or it ends as a dark chip at the rim
  vec3 ink = texture2D(painting, vec2(hand * turn / 6.2831853, (at.y + 0.92) / 1.86)).rgb;
  paper *= mix(vec3(1.0), ink, painted * (1.0 - 0.6 * open) * (1.0 - 0.8 * far) * smoothstep(0.05, 0.55, facing));
  paper *= 1.0 - vec3(0.13, 0.25, 0.32) * glued * (1.0 - 0.6 * open);
  paper = mix(paper, vec3(1.0, 0.68, 0.33) * (1.08 - 0.45 * past), 0.7 * open);
  vec2 hoop = (vec2(front.y, back.y) + 0.905) / (0.012 + 0.6 * dot_);
  hoop = exp(-hoop * hoop) * vec2(1.0, 0.7 * open);
  paper *= 1.0 - vec3(0.55, 0.66, 0.74) * max(hoop.x, hoop.y) * min(1.0, 0.03 / dot_) * (1.0 - 0.5 * far);
  paper += vec3(0.55, 0.57, 0.45) * (0.70 * exp(-burn * mix(mix(55.0, 90.0, open), 24.0, blaze)) + 0.22 * exp(-burn * 14.0)) * mix(0.85, 1.0, blaze) * alive * alive;
  paper *= vec3(1.0, mix(0.80, 1.0, alive), mix(0.60, 1.0, alive)) * (0.8 + 0.2 * max(l.w, 1.0));
  // The large ones at the edges are held back, or they rival the name and the moon
  paper *= 1.0 - mix(0.03, 0.07, close) * (1.0 - blaze);
  // Haze dims and reddens a distant one and lets a little of the night through
  paper *= mix(vec3(1.0), vec3(0.93, 0.79, 0.62), far);
  // Coming and going, it lets the night through sooner than its light goes: the other way
  // round it would be a brown ghost. A mere flicker must not, or a small one behind shines through
  return col * (1.0 - body * min(1.0, alive * alive * 1.3) * (1.0 - 0.03 * far)) + paper * body * alive * (1.0 - 0.03 * far);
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
    // That of one right before us would lie below the picture
    if (air[i] >= 0.0) col += lanternColumn(p, depth, tilt, lanterns[i], lanterns[i].y);
  col *= 1.0 - 0.85 * smoothstep(0.12, 0.27, depth);
  // One let go nearby is mirrored nearby, and only on this side of itself
  if (touched.x > 0.0) for (int i = 0; i < ${MAX_RELEASED}; i++) {
    float g = afloat[i];
    col += lanternColumn(p, depth, tilt, lanterns[i + ${MAX_LANTERNS}], lanterns[i + ${MAX_LANTERNS}].y + 2.0 * g)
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
  bool above = p.y >= -bay;
  vec2 at = vec2(p.x, p.y + bay), spot = vec2(p.x, p.y + footing), ring = vec2(0.0);
  float soft = 1.0 / size.y, swell = 0.0, fine = 0.0, tilt = 0.0, reach = 0.0;
  if (!above) {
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
  if (above) {
    // Overhead the scene meets the page above it
    float roof = smoothstep(0.62 - shore, 1.0 - shore, p.y) * ceiling;
    col = mix(col, GROUND, roof) + stars(p) * (1.0 - roof);
    col = moonOver(col, p);
  } else {
    col *= mix(0.86, 0.50, smoothstep(0.0, 0.30, depth));
    col += vec3(0.060, 0.074, 0.094) * NIGHT * tilt * (0.3 + reach) * (0.4 + afterglow(vec2(p.x, 0.1)));
    col += lanternColumns(vec2(p.x + ring.x * 0.030, p.y), depth, tilt,
      smoothstep(-0.04, 0.32, fine + swell * 0.35 + ring.y * 0.5));
    // The distant ones leave a faint warm shimmer on the far water
    if (depth < 0.40) {
      vec2 uv = vec2((p.x + ring.x * 0.030 + tilt * (0.006 + depth * 0.09)) * size.y / size.x + 0.5, depth / (1.0 - shore));
      vec2 up = vec2(0.0, 0.010 + depth * 0.11);
      vec3 warm = texture2D(shimmer, uv).rgb + 0.8 * (texture2D(shimmer, uv + up).rgb + texture2D(shimmer, uv - up).rgb);
      col += dot(warm, vec3(0.6, 0.3, 0.1)) * vec3(1.45, 0.80, 0.24) * 0.62 * smoothstep(-0.02, 0.34, fine + swell * 0.35 + ring.y * 0.5) * (1.0 - smoothstep(0.10, 0.36, depth));
    }
    // The moon's path: glitter that widens and breaks towards the viewer
    float path = (p.x - moon.x + tilt * 0.10 * reach) / ((0.022 + depth * 0.26));
    col += vec3(0.42, 0.43, 0.45) * mix(vec3(1.0), PEARL / 0.98, visit) * exp(-path * path)
      * smoothstep(0.02, 0.34, fine + swell * 0.5)
      * (1.0 - smoothstep(0.10, 0.22, depth)) * step(0.0001, moon.z);
    vec2 h = vec2(p.x + tilt * 0.016 * reach + ring.x * 0.014, depth + tilt * 0.060 * reach + ring.y * 0.030);
    col += vec3(0.78, 0.83, 0.92) * headlineAt(h, 0.5 + depth * 16.0)
      * 0.30 * (1.0 - smoothstep(0.0, min(0.17, headlineBox.w * 0.85), depth));
    // Her image, broken up by the ripples
    if (flying > 0.0)
      col += changE(vec2(p.x + tilt * 0.050 * reach + ring.x * 0.02, depth + tilt * 0.13 * reach + ring.y * 0.03), 2.5).rgb
        * vec3(0.80, 0.92, 1.10) * 0.24 * flying * (1.0 - smoothstep(0.16, 0.36, depth));
    // Their near slopes catch the sky, and the hollows between them are dark
    vec3 sheen = vec3(0.115, 0.140, 0.175) * NIGHT * ring.y;
    col += sheen * 0.5;
    col = max(mix(col, GROUND, smoothstep(shore * 0.35, shore * 0.98, depth)) + sheen * 0.5, 0.0);
  }
  // Mist drifts over the far water in banks. It climbs the shore softly and thins
  // out along the woods, so it never draws a line from side to side
  float lying = exp(-(p.y > 0.0 ? p.y * 30.0 : -p.y * 75.0));
  float drift = lying > 0.003 ? fbm(vec2(p.x * 2.3 - time * 0.012, p.y * 16.0 + time * 0.004 + 6.0)) : 0.0;
  lying *= (0.10 + 0.90 * smoothstep(0.32, 0.68, drift)) * (1.0 - 0.72 * land);
  vec4 mist = vec4(vec3(0.150, 0.180, 0.222) * NIGHT * (0.70 + 0.6 * afterglow(vec2(p.x, 0.1))), lying * 0.52);
  // The lanterns of the sky hang behind the mist, those let go nearby before it. Both in one
  // loop, for the same reason as above: lantern() is by far the longest function
  for (int i = 0; i < ${MAX_ALL}; i++) {
    bool own = i >= ${MAX_LANTERNS};
    if (i == ${MAX_LANTERNS}) col = mix(col, mist.rgb, mist.a);
    if (own ? touched.x > 0.0 : above)
      col = lantern(col, p, lanterns[i], own ? float(i - ${MAX_LANTERNS}) + 40.0 : float(i), air[i]);
  }
  if (sparking > 0.0) for (int i = 0; i < ${MAX_SPARKS}; i++) col = sparkle(col, p, sparks[i], float(i));
  if (flying > 0.0) {
    // A little of the moon's light goes with her
    vec2 near = (p - flier.xy) / flier.z;
    col += vec3(0.075, 0.095, 0.125) * flying * exp(-dot(near, near) * 2.6);
    vec4 her = changE(p, -0.5);
    vec2 toward = normalize(moon.xy - flier.xy + vec2(0.0001, 0.02));
    float open_ = 1.0 - changE(p + toward * flier.z * 0.035, 1.5).a;
    vec3 lit = moonlit(her, p, open_, smoothstep(-0.55, 0.45, dot(near, toward)), ember[0]);
    col = col * (1.0 - her.a * flying) + lit * flying;
  }
  if (leap.w > 0.0) {
    vec4 it = rabbit(p, -0.5);
    vec2 toward = normalize(moon.xy - hare.xy + vec2(0.0001, 0.02));
    float open_ = 1.0 - rabbit(p + toward * hare.z * 0.10, 1.5).a;
    vec3 lit = moonlit(it, p, open_, smoothstep(-0.7, 0.5, dot((p - hare.xy) / hare.z, toward)), ember[1]);
    col = col * (1.0 - it.a * leap.w) + lit * leap.w;
  }
  for (int i = 0; i < ${MAX_SHED}; i++) {
    if (shed[i].z == 0.0) break;
    col = falling(col, p, shed[i], shedRest[i], 0.5);
  }
  if (stray.w > 0.0) col = falling(col, p, stray, settled, 0.4);
  // Grain hides banding in the dark gradients
  col += (hash(gl_FragCoord.xy + fract(time) * 61.0) - 0.5) * 0.014;
  gl_FragColor = vec4(col, 1.0);
}
`;

/**
 * These few hang between NEAR and FAR, and the swarm (SWARM) goes on from there down to
 * specks. A handful of tiny ones among large ones read as dots; many of every size read as
 * distance. The air helps (the far ones are softer, redder and dimmer), and so does how far
 * one looks up into them, and how they slide past each other when the pointer moves. Every
 * one grows as it rises, because the wind brings it closer. In the hero they keep to the
 * sides, so that none passes behind the name: the middle belongs to the swarm.
 * All of them rise at one pace, so the sky stays as evenly filled as it was laid out: with
 * two paces the fast ones kept catching up, and bunches and holes came and went. The lanes
 * and starts were searched over the whole cycle, together with those the lake lets go
 * itself (OWN), for the smallest holes in the sky and as many on the left as on the right.
 * Neighbours differ in distance where they can, and no two overlap from 320 to 2560 px
 * wide. None meets the moon, or on a phone hides the pagoda, and the sky never empties or
 * fills up: check again after changing a size, lane, climb, distance or period.
 * On a wide screen a lane that leans by more than about 0.1 slides sideways faster than
 * it rises, and seems to flee to the edge.
 */
interface Flight {
  period: number;
  /**
   * Lane at the shore, lane at the top (-1 to 1 across), start in the period, and how far
   * away: 0 is this side of the lake, 1 the other. The far ones come first, so that the
   * near ones are drawn over them.
   */
  paths: [number, number, number, number][];
}
/** Half height at the water and at the top, in section heights, and the share of the sky it climbs. */
const NEAR = { size: [0.04, 0.061], climb: 1 };
const FAR = { size: [0.027, 0.031], climb: 0.9 };
/**
 * In the hero, on a wide screen, those with a distance below 0 pass right before us at the
 * side edges: large and partly outside the picture. They drift in from
 * the side, and out again below the menu, rise faster than the others and leave over the top, so they never light up or go
 * out in view. At the closing lake they are near ones like any other.
 */
const CLOSE = { size: [0.07, 0.083], climb: 1.55 };

const FLIGHTS: Flight = {
  period: 156,
  paths: [
    [-0.904, -0.929, 0.759, 0.95],
    [0.805, 0.763, 0.266, 0.75],
    [-0.65, -0.612, 0.667, 0.4],
    [0.546, 0.502, 0.048, 0.2],
    [0.91, 0.91, 0.4, -0.5],
    [-0.81, -0.767, 0.909, -0.5],
  ],
};

/** A tablet's narrower sky fills up sooner. */
const TABLET_FLIGHTS: Flight = {
  period: 156,
  paths: [
    [-0.802, -0.753, 0.558, 1],
    [0.5, 0.5, 0.343, 0.8],
    [0.847, 0.871, 0.067, 0.15],
    [-0.44, -0.47, 0.828, 0],
  ],
};

/** A phone has room for fewer, with lanes searched the same way. */
const PHONE_FLIGHTS: Flight = {
  period: 156,
  paths: [
    [-0.529, -0.62, 0.434, 1],
    [0.414, 0.492, 0.082, 0.4],
    [-0.393, -0.486, 0.76, 0.15],
    [0.668, 0.767, 0.6, 0],
  ],
};

/** Beside the closing words on a phone or tablet, lanterns keep to the sides. */
const CLOSING_FLIGHTS: Flight = {
  period: 130,
  paths: [
    [0.89, 0.89, 0.42, 1],
    [-0.9, -0.9, 0.67, 0.8],
    [0.86, 0.86, 0.92, 0.5],
    [-0.87, -0.87, 0.17, 0.3],
  ],
};

/**
 * How many distant lanterns there are. Seen from the shore, lanterns let go all over the
 * country beyond the mountains are many and tiny, and only few of them are near.
 * The seeds were searched over the first minutes for few overlaps, an even balance of left and
 * right, and no wide gap: look again after a change to the numbers here or in SWARM_VERTEX.
 */
const SWARM = {
  desktop: { count: 78, seed: 452 },
  tablet: { count: 50, seed: 1384 },
  phone: { count: 30, seed: 327 },
  /** The closing words need the middle. On a phone nothing is left beside them. */
  closing: { count: 40, seed: 608 },
  closingPhone: { count: 0, seed: 0 },
};
type Swarm = (typeof SWARM)["desktop"];
/** The texture unit of their picture, after the name, the moon and Chang'e. The next one holds their shimmer. */
const SWARM_UNIT = 4;
/**
 * Lane, distance, start and height of each, the far ones first. A new one takes the freest
 * of some random places: evenly spaced they would stand in rows, and by chance alone in heaps.
 */
const swarmOf = ({ count, seed: first }: Swarm) => {
  const all: number[][] = [];
  for (let i = 0; i < count; i++) {
    const far = Math.sqrt(1 - (i + 0.5) / count);
    let best: number[] = [];
    let freest = -1;
    for (let n = 0; n < 8; n++) {
      const seed = i * 8 + n + first * 1000;
      const lane = 2 * chance(seed) - 1;
      const start = chance(seed + 5000);
      const room = Math.min(
        ...all.map(([x, , s]) =>
          Math.hypot(x - lane, 1.6 * (0.5 - Math.abs(0.5 - Math.abs(s - start))))
        ),
        9
      );
      if (room > freest) [freest, best] = [room, [lane, far, start, chance(seed + 9000)]];
    }
    all.push(best);
  }
  return new Float32Array(all.flat());
};

interface SwarmView {
  size: [number, number];
  shore: number;
  time: number;
  eye: number;
  span: number;
  moon: number[];
  moonRest: number[];
  words: number;
  name: number[];
  poke: number[];
}
/** Sets up the picture of the distant lanterns and hands over what draws it. */
const prepareSwarm = (gl: WebGLRenderingContext, program: WebGLProgram) => {
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [uSize, uShore, uTime, uEye, uSpan, uMoon, uMoonRest, uWords, uName, uPoke] = [
    "size",
    "shore",
    "time",
    "eye",
    "span",
    "moon",
    "moonRest",
    "words",
    "name",
    "poke",
  ].map(at);
  const drift = gl.getAttribLocation(program, "drift");
  const points = gl.createBuffer();
  // Their picture, and a sixth of its size the shimmer: small, it is blurred for nothing
  const pictures = [1, 6].map((less, i) => {
    const texture = gl.createTexture();
    const unit = gl.TEXTURE0 + SWARM_UNIT + i;
    gl.activeTexture(unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return {
      less,
      texture,
      unit,
      frame: gl.createFramebuffer(),
      wide: 0,
      tall: 0,
    };
  });
  gl.activeTexture(gl.TEXTURE0);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enableVertexAttribArray(drift);
  let laid: Swarm | null = null;
  return (
    swarm: Swarm,
    { size, shore, time, eye, span, moon, moonRest, words, name, poke }: SwarmView
  ) => {
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, points);
    if (laid !== swarm) gl.bufferData(gl.ARRAY_BUFFER, swarmOf(swarm), gl.STATIC_DRAW);
    laid = swarm;
    gl.vertexAttribPointer(drift, 4, gl.FLOAT, false, 0, 0);
    gl.uniform1f(uShore, shore);
    gl.uniform1f(uTime, time);
    gl.uniform1f(uEye, eye);
    gl.uniform1f(uSpan, span);
    gl.uniform3fv(uMoon, moon);
    gl.uniform3fv(uMoonRest, moonRest);
    gl.uniform1f(uWords, words);
    gl.uniform2fv(uName, name);
    gl.uniform3fv(uPoke, poke);
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.BLEND);
    for (const one of pictures) {
      const wide = Math.ceil(size[0] / one.less);
      const tall = Math.max(1, Math.round((size[1] * (1 - shore)) / one.less));
      gl.bindFramebuffer(gl.FRAMEBUFFER, one.frame);
      if (one.wide !== wide || one.tall !== tall) {
        Object.assign(one, { wide, tall });
        gl.activeTexture(one.unit);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, wide, tall, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.framebufferTexture2D(
          gl.FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          gl.TEXTURE_2D,
          one.texture,
          0
        );
        gl.activeTexture(gl.TEXTURE0);
      }
      gl.viewport(0, 0, wide, tall);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uSize, size[0] / one.less, size[1] / one.less);
      gl.drawArrays(gl.POINTS, 0, swarm.count);
    }
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, size[0], size[1]);
  };
};

/** How far the nearest lanterns slide aside, in section heights, when the viewer moves the pointer across. */
const PARALLAX = 0.026;

/** Set to false for the same night without a moon or its glitter. */
const MOON = true;
/** The near side, made from the moon map in NASA's CGI Moon Kit (svs.gsfc.nasa.gov/4720). */
const MOON_PICTURE = "/images/moon.webp";
/**
 * Touch the moon, and Chang'e flies to it over the lake, as in the legend. Her picture was
 * painted by Gemini and cut into layers for this page, with her rabbit in three leaps. It is not loaded before it is needed.
 */
const GODDESS_PICTURE = "/images/change-flying.webp";
/** Plum branches in ink and red on mulberry paper, painted by scripts/paint_lantern.mjs. */
const LANTERN_PICTURE = "/images/lantern-paper.webp";
/** Seconds she flies, and how long the moon stays lit after she has reached it. */
const FLIGHT = { wide: 10, narrow: 7.5, calm: 6.5 };
const VISIT = 6;
/**
 * Seconds the rabbit is behind her: close at her hem on the way, and later at the moon, so that
 * each is seen there alone. And how long one of its leaps takes.
 */
const HARE = { close: 1.05, behind: 1.4, leap: 1.05 };
/** Share of the flight after which she has reached the moon: the rest she hangs before it. */
const HOVER = 0.89;
/** Seconds between two strokes of her arms. */
const STROKE = 2.7;
/** Seconds that a petal she has lost lies on the water until it is gone. */
const PETAL_REST = 5;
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
/** Seconds a released lantern takes to go out when it has to make room for a new one. */
const FADE = 1.6;
/** Before lanterns go out they fly on for this long, until they are this small. At full size a fading one is a brown ghost. */
const AWAY = { over: 15, size: 0.42, fade: 2.6 };
/** How much smaller a lantern is, so many seconds before it is gone. Its last light shrinks to a spark. */
const awaySize = (left: number) =>
  (AWAY.size + (1 - AWAY.size) * ease(0, AWAY.over, left)) *
  (0.35 + 0.65 * ease(0, 1.3 * AWAY.fade, left));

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
  /** Where the viewer stood then: it slides aside from there. */
  eye: number;
  /** Let go by the lake and not by a visitor. */
  own?: boolean;
}
const RELEASED_LIFE = 100;

/** What a visitor can also do without a pointer. */
export interface LakeActions {
  release: () => void;
  touchMoon: () => void;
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
 * Now and then someone goes up through one of them with a light, the pagoda and the pavilion
 * in turn. Slower and dimmer than a touch: it is there to be noticed, not to call out.
 * The first comes early, before most visitors scroll on.
 */
const OWN_WAKE = {
  first: 3,
  every: 45,
  storey: 0.9,
  stay: 10,
  dim: 6,
  light: 0.7,
};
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
    [0.34, 0.4, 0.098],
    [0.5, 0.4, -0.139],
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
  /** Tells when Chang'e has reached the moon, and when its light goes. */
  onVisit?: (home: boolean) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  const wakeRef = useRef<(() => void) | null>(null);
  const [lake, setLake] = useState<{
    gl: WebGLRenderingContext;
    program: WebGLProgram;
    swarm: WebGLProgram;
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
      const build = (vertex: string, fragment: string) => {
        const program = gl.createProgram()!;
        gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
        gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
        gl.linkProgram(program);
        return program;
      };
      const programs = [build(VERTEX, FRAGMENT), build(SWARM_VERTEX, SWARM_FRAGMENT)];
      const [program, swarm] = programs;
      const check = () => {
        const waiting =
          parallel &&
          !gl.isContextLost() &&
          !programs.every((one) => gl.getProgramParameter(one, parallel.COMPLETION_STATUS_KHR));
        if (waiting) {
          rafId = requestAnimationFrame(check);
        } else if (programs.every((one) => gl.getProgramParameter(one, gl.LINK_STATUS))) {
          setLake({ gl, program, swarm });
        } else {
          console.error("Night lake:", ...programs.map((one) => gl.getProgramInfoLog(one)));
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
    const { gl, program, swarm } = lake;
    const drawSwarm = prepareSwarm(gl, swarm);
    gl.useProgram(program);
    gl.uniform1i(gl.getUniformLocation(program, "swarm"), SWARM_UNIT);
    gl.uniform1i(gl.getUniformLocation(program, "shimmer"), SWARM_UNIT + 1);
    const triangle = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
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
    const uPagodaLamps = at("pagodaLamps");
    const uPavilionLamps = at("pavilionLamps");
    const uAir = at("air");
    const uSparks = at("sparks");
    const uSparking = at("sparking");
    const uAfloat = at("afloat");
    const uRings = at("rings");
    const uTouched = at("touched");
    const uVisit = at("visit");
    const uFlier = at("flier");
    const uFlying = at("flying");
    const uShed = at("shed");
    const uShedRest = at("shedRest");
    const uPose = at("pose");
    const uHare = at("hare");
    const uLeap = at("leap");
    const uEmber = at("ember");
    const uWarmth = at("warmth");
    const uStray = at("stray");
    const uSettled = at("settled");
    const uPainted = at("painted");
    // Only a scene that follows other content has to fade into it at the top
    gl.uniform1f(at("ceiling"), headlineRef ? 0.5 : 0.95);
    gl.uniform4f(uBox, 0, 0, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    // The moon stays a plain disc until its picture has loaded
    gl.uniform1i(at("moonFace"), 1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([212, 210, 205, 255])
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.uniform1i(at("goddess"), 2);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    // So do the lanterns keep plain paper
    gl.uniform1i(at("painting"), 3);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([255, 255, 255, 255])
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.activeTexture(gl.TEXTURE0);
    /** When the painting on the lanterns had loaded: it comes into view within a second. */
    let paintedAt = Infinity;

    // The lake moves gently enough to go on. Only the moon must not rush at the viewer
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const touchOnly = window.matchMedia("(hover: none)").matches;
    /** Those of the sky and those let go, in the one list the shader goes through. */
    const places = new Float32Array(MAX_ALL * 4);
    const airs = new Float32Array(MAX_ALL);
    const positions = places.subarray(0, MAX_LANTERNS * 4);
    const airAt = airs.subarray(0, MAX_LANTERNS);
    let width = 1;
    let height = 1;
    let waterline = shore;
    // Half width and top of the name: the towers, the near moon and the lake's own
    // lanterns keep clear of it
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

    // What visitors do: lanterns let go, rings on the water, a touch of the moon
    const slots: (Released | null)[] = Array(MAX_RELEASED).fill(null);
    const releasedAt = places.subarray(MAX_LANTERNS * 4);
    const releasedAir = airs.subarray(MAX_LANTERNS);
    const afloat = new Float32Array(MAX_RELEASED);
    const drops: {
      x: number;
      depth: number;
      born: number;
      strength: number;
    }[] = [];
    const ringsAt = new Float32Array(MAX_RINGS * 4);
    let releases = 0;
    let goddessReady = false;
    /** When she set out, and how far the moon has lit up for her. */
    let flownAt = -Infinity;
    let visit = 0;
    /** Petals on her way: where and when each left her, how far down it meets the water, and after how long. */
    interface Petal {
      x: number;
      y: number;
      born: number;
      seed: number;
      depth: number;
      fall: number;
      landed: boolean;
    }
    const petals: Petal[] = [];
    const shedAt = new Float32Array(MAX_SHED * 4);
    const shedRestAt = new Float32Array(MAX_SHED * 2);
    const lose = (x: number, y: number) => {
      const seed = sheds++;
      // One in full view must not vanish for a new one
      if (petals.length === MAX_SHED || x < -width / height / 2 - 0.02) return;
      const depth = waterline * (0.12 + 0.34 * chance(seed + 40));
      const fall = 1 + (y + depth) / (0.046 + 0.016 * chance(seed + 100));
      petals.push({ x, y, born: clock, seed, depth, fall, landed: false });
    };
    /** Where a petal is by now. It sinks from side to side and touches down gently. */
    const petalAt = ({ x, y, born, seed, depth, fall }: Petal) => {
      const age = clock - born;
      const t = Math.min(1, age / fall);
      const last = Math.max(0, t - 0.8);
      const way = (t - 1.75 * last * last) / 0.93;
      // Swaying and turning die down before it lies still
      const moved = fall * (t - 2.5 * last * last);
      const afloat = 1 - Math.exp(-Math.max(0, age - fall) / 1.8);
      const sway = Math.sin(moved * 1.6 + seed * 2) - Math.sin(seed * 2);
      return {
        x: x + 0.012 * sway + 0.004 * moved + 0.008 * afloat,
        y: y - (y + depth) * ((way * way) / (way + 0.12)) * 1.12,
        turn: 1 + (seed % 7) + moved * (0.9 + 0.6 * chance(seed + 20)) + 0.4 * afloat,
        light: ease(0, 0.5, age) * (1 - ease(fall + 2.2, fall + PETAL_REST, age)),
        lies: ease(fall - 0.7, fall + 0.25, age),
      };
    };
    let shedNext = 0;
    let ringNext = 0;
    let landed = 0;
    /** How steeply she climbed a moment ago: her body follows. */
    let climbed = 0;
    /** How the air she stirs moves the lanterns: how far, how fast, and how it fans the flame. */
    const wakes = new Map<number, { x: number; y: number; vx: number; vy: number; heat: number }>();
    let sheds = 0;
    let moonFound = false;
    let overMoon = false;
    /** Where the viewer stands, from -1 to 1 across, and where the pointer draws them. */
    let eye = 0;
    let eyeWanted = 0;
    /** Between the two, so that the slide starts as softly as it ends. */
    let eyeLeaning = 0;
    const slide = (far: number, since = 0) => (since - eye) * PARALLAX * (1 - 0.5 * far);
    /** Touched, but its pictures are still on their way. */
    let opening = false;
    let warmth = 0;
    let strays = 0;
    let strayBorn = STRAY.first;
    let strayLanded = false;
    let visiting = false;
    /** When each lantern was last touched, by place in the flights or by seed. */
    const flares = new Map<number, Flare>();
    const sparks: {
      x: number;
      y: number;
      z: number;
      born: number;
      far: number;
      eye: number;
    }[] = [];
    const sparksAt = new Float32Array(MAX_SPARKS * 4);
    /** When the pagoda and the pavilion last woke, by themselves or touched, and how brightly they burn. */
    const woken = [0, 1].map(() => ({
      at: -Infinity,
      by: WAKE as typeof WAKE & { light?: number },
      light: 0,
    }));
    let ownWakes = 0;
    const heatOf = (id: number) => 1 + (flares.get(id)?.heat ?? 0) + (wakes.get(id)?.heat ?? 0);
    const liftOf = (id: number) => flares.get(id)?.lift ?? 0;
    const wakeOf = (id: number) => wakes.get(id) ?? { x: 0, y: 0 };
    const touchLantern = (id: number, [x, y, z]: Float32Array) => {
      const now = flares.get(id);
      flares.set(id, { heat: 0, lift: 0, speed: 0, ...now, born: clock });
      // Quick touches of the same one would pile up its sparks
      if (calm || (now && clock - now.born < 0.5)) return;
      if (sparks.length === MAX_SPARKS) sparks.shift();
      const far =
        id < MAX_LANTERNS ? airAt[id] : releasedAir[slots.findIndex((one) => one?.seed === id)];
      sparks.push({ x, y, z, born: clock, far, eye });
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
    const tendLamps = (dt: number) => {
      if (!calm && clock > OWN_WAKE.first + ownWakes * OWN_WAKE.every) {
        const one = woken[ownWakes++ % 2];
        if (one.light < 0.01) Object.assign(one, { at: clock, by: OWN_WAKE });
      }
      woken.forEach((one) => {
        const { stay, dim, light = 1 } = one.by;
        const wanted = light * (1 - ease(stay, stay + dim, clock - one.at));
        one.light += (wanted - one.light) * Math.min(1, dt * 9);
      });
    };
    const lampsOf = (tower: number): [number, number] => {
      const { at, by, light } = woken[tower];
      return [Math.min(6, (clock - at) / by.storey), light];
    };
    /** Where the moon is now: x, y, radius. */
    let moonNow = [0, 0, 0];
    /** Where the sky was last touched: the distant lanterns around it flare up. */
    let poked = { x: 0, y: 0, born: -1000 };

    /** Draws the valley closer together on a narrow screen. */
    const spanOf = () => Math.max(1, Math.min(2.4, (1.1 * height) / width));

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
        const left = RELEASED_LIFE - age;
        const z =
          (near + ((headlineRef ? 0.026 : 0.033) * small - near) * ease(0, 1, lift)) *
          awaySize(left);
        const top = sky * (0.6 + 0.27 * chance(one.seed + 7));
        const y = -g + z * 0.93 + lift * top;
        // It passes behind the letters at full strength: dimmed, it is a brown ghost
        const light =
          ease(0, 1.1, age) *
          ease(0, 0.7 * AWAY.fade, left) *
          (one.leaving === null ? 1 : 1 - ease(0, FADE, clock - one.leaving));
        const flicker =
          1 +
          Math.sin(clock * (1.7 + chance(one.seed + 9)) + one.seed * 7) * 0.05 +
          Math.sin(clock * (5.1 + chance(one.seed + 3)) + one.seed * 3) * 0.025;
        // The section may have become narrower
        const edge = Math.max(0, halfWidth - z * 0.9);
        one.x = Math.max(-edge, Math.min(edge, one.x));
        const far = ease(0, 1, lift);
        // Not while it still lies on the water, which does not slide
        const x =
          one.x +
          Math.sin(clock * 0.35 + one.seed * 2.4) * z * 0.12 * Math.min(1, q * 8) +
          slide(far, one.eye) * ease(1, 7, age);
        releasedAt.set(
          [
            x + wakeOf(one.seed).x,
            y + z * liftOf(one.seed) + wakeOf(one.seed).y,
            z,
            light * flicker * heatOf(one.seed),
          ],
          i * 4
        );
        afloat[i] = g;
        releasedAir[i] = far;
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
        if (moonNow[2] > 0) part(moonNow[0], moonNow[1], moonNow[2]);
        for (const [tx, ty, tall] of landmarks) part(tx, ty, tall);
        const breeze = one.breeze * 0.006;
        // A lantern goes up, not along: the wind leans its path, a little more to part
        // two of them. Near the water it hardly rises yet, and would slide off sideways
        const rising = one.height === null ? 0 : Math.max(0, (y - one.height) / dt);
        one.height = y;
        const lean = (wanted: number, most: number) => Math.max(-most, Math.min(most, wanted));
        let wanted = lean(push * 0.08, 0.004 + 1.5 * rising) + breeze;
        // The closing words and links stand in the middle: it leans away from them, and
        // passes behind them if it was let go right below
        const words = headlineRef ? 0 : (width < 640 ? 125 : 270) / height + 0.7 * z;
        const inside = words - Math.abs(x);
        if (inside > 0) wanted += (x < 0 ? -1 : 1) * lean(0.012 + inside, 0.3 * rising);
        one.speed += (wanted - one.speed) * Math.min(1, dt * 1.6);
        one.x += one.speed * dt;
      });
    };

    const flightTime = () => (calm ? FLIGHT.calm : width < 640 ? FLIGHT.narrow : FLIGHT.wide);
    /**
     * Chang'e a while after she set out: x, y, half her length, how steeply she climbs, and
     * how clearly she is seen. She comes in from the left, sweeps low over the name and rises
     * to the moon, always to the right, since a picture that turned round would look like paper.
     */
    const changEAt = (age: number): [number, number, number, number, number] => {
      const time = flightTime();
      if (age < 0 || age >= time) return [0, 0, 1, 0, 0];
      const halfWidth = width / height / 2;
      const sky = 1 - waterline;
      const [mx, my, radius] = moonNow;
      const long = Math.min(0.22, halfWidth * 0.72);
      // With reduced motion she does not cross the sky: she appears on her way and fades
      // Every stroke of her arms carries her on a little faster
      const surge = 0.011 * Math.sin((2 * Math.PI * age) / STROKE) * Math.sin(Math.PI * Math.min(1, age / time));
      const t = calm ? 0.5 : age / time + surge;
      // She slows down as she gets near, and stays before the moon for a moment
      const s = 1 - Math.pow(Math.max(0, 1 - t / HOVER), 1.2);
      const x0 = -halfWidth - long;
      const low = Math.max(nameTop + 0.5 * long, sky * 0.36);
      const xs = [x0, x0 + (mx - x0) * 0.42, x0 + (mx - x0) * 0.8, mx];
      const ys = [low + 0.10, low - 0.06, low + 0.02, my];
      const on = ([a, b, c, d]: number[]) =>
        (1 - s) ** 3 * a + 3 * (1 - s) ** 2 * s * b + 3 * (1 - s) * s * s * c + s ** 3 * d;
      const along = ([a, b, c, d]: number[]) =>
        (1 - s) ** 2 * (b - a) + 2 * (1 - s) * s * (c - b) + s * s * (d - c);
      const size = long + (radius * 0.75 - long) * ease(0.3, 1, s);
      const light = calm
        ? ease(0, 1.2, age) * (1 - ease(time - 1.5, time, age))
        : 1 - ease(0.96, 0.999, age / time);
      const bob = calm ? 0 : Math.sin(age * 1.5) * 0.006 * (1 - s);
      return [on(xs), on(ys) + bob, size, 0.75 * Math.atan2(along(ys), along(xs)), light];
    };
    /** The rabbit follows on the same way in leaps: x, y, half its cell, its turn, two of its poses, how far between them, light. */
    const hareAt = (age: number) => {
      const late = age - HARE.close - (HARE.behind - HARE.close) * ease(0.74, 0.96, age / flightTime());
      if (calm || late < 0 || late >= flightTime()) return [0, 0, 1, 0, 0, 0, 0, 0];
      const [x, y, long, climb] = changEAt(late);
      const [, , radius] = moonNow;
      const full = changEAt(0.01)[2];
      const u = (late % HARE.leap) / HARE.leap;
      // Close to the moon it stays large enough to be seen
      const size = Math.max(0.17 * long, 0.42 * radius);
      // It comes down softly, as if on a cloud
      const up = Math.sin(Math.PI * u);
      const high = 0.95 * size * (0.4 + 0.6 * Math.min(1, long / full)) * Math.pow(up, 1.5);
      const turn = 0.6 * climb + 0.32 * Math.cos(Math.PI * u) * Math.sqrt(up);
      // Stretched, tucked up, coming down; each passes quickly into the next
      const [from, to, next] = u < 0.36 ? [0, 0.36, 1] : u < 0.7 ? [1, 0.7, 2] : [2, 1, 0];
      const light = 1 - ease(0.96, 0.999, late / flightTime());
      return [x, y - long * 0.10 + high, size, turn, from, next, ease(to - 0.045, to, u), light];
    };

    /** She stirs the air: lanterns she passes swing aside, bob, and burn up for a moment. */
    const stir = (dt: number, age: number) => {
      const [hx, hy, long, , light] = changEAt(age);
      const reach = 0.10 + 0.35 * long;
      const each = (id: number, x: number, y: number, z: number) => {
        let one = wakes.get(id);
        const dx = x - hx;
        const dy = y - hy;
        const near = light * Math.max(0, 1 - Math.hypot(dx, dy * 1.3) / (reach + z));
        if (!one) {
          if (near <= 0) return;
          wakes.set(id, (one = { x: 0, y: 0, vx: 0, vy: 0, heat: 0 }));
        }
        const push = calm ? 0 : near * near;
        one.vx += (push * 0.10 - one.x * 5 - one.vx * 1.3) * dt;
        one.vy += (push * (dy < 0 ? -0.05 : 0.07) - one.y * 5 - one.vy * 1.3) * dt;
        one.x += one.vx * dt;
        one.y += one.vy * dt;
        one.heat += (0.55 * near - one.heat) * Math.min(1, dt * 3);
        if (near <= 0 && Math.abs(one.x) + Math.abs(one.y) + one.heat < 0.0004) wakes.delete(id);
      };
      if (light <= 0 && !wakes.size) return;
      for (let n = 0; n < MAX_LANTERNS; n++)
        if (positions[n * 4 + 3] > 0.05) each(n, positions[n * 4], positions[n * 4 + 1], positions[n * 4 + 2]);
        else wakes.delete(n);
      slots.forEach((one, n) => {
        if (one) each(one.seed, releasedAt[n * 4], releasedAt[n * 4 + 1], releasedAt[n * 4 + 2]);
      });
    };

    /** Moves everything a visitor has started on by dt seconds. */
    const advance = (dt: number) => {
      steer(dt);
      burn(dt);
      tendLamps(dt);
      eyeLeaning += (eyeWanted - eyeLeaning) * Math.min(1, dt * 3);
      eye += (eyeLeaning - eye) * Math.min(1, dt * 3);
      const age = clock - flownAt;
      const time = flightTime();
      const flies = age < time;
      // The moon lights up when the rabbit is home too
      const arrived = calm ? time : time + HARE.behind;
      const home = age > arrived - 0.5 && age < arrived + VISIT;
      stir(dt, age);
      visit = Math.max(0, Math.min(1, visit + (home ? dt / 0.8 : -dt / 1.8)));
      const there = home && age > arrived;
      if (there !== visiting) onVisit?.((visiting = there));
      if (age < time * 0.75 && !calm && clock > shedNext) {
        const [x, y, long, climb] = changEAt(age);
        const back = long * (0.2 + 0.6 * chance(sheds + 60));
        lose(x - back * Math.cos(climb), y - back * Math.sin(climb) - long * 0.12);
        shedNext = clock + 0.38 + 0.3 * chance(sheds + 80);
      }
      if (!calm && flies) {
        const [x, y, long, climb] = changEAt(age);
        climbed += (climb - climbed) * Math.min(1, dt * 1.4);
        // The water feels her pass
        if (clock > ringNext && age > 0.8 && age < time * 0.6) {
          ringNext = clock + 0.55;
          ring(x - long * 0.2, Math.min(waterline * 0.5, y * 0.55), 0.42);
        }
      }
      // Where the rabbit comes down, petals fly up
      const leaps = calm || age < HARE.close + 0.6 ? 0 : Math.floor((age - HARE.close) / HARE.leap);
      if (leaps > landed && age < time * 0.72 + HARE.behind) {
        const [x, y, size] = hareAt(age);
        for (let n = 0; n < 2; n++) lose(x + (n - 0.3) * size * 0.8, y - size * 0.6);
      }
      landed = leaps;
      for (let n = petals.length - 1; n >= 0; n--) {
        const one = petals[n];
        const past = clock - one.born - one.fall;
        // A ring for every other one: for all of them the water would be full of rings
        if (past > 0 && !one.landed) {
          one.landed = true;
          if (one.seed % 2) ring(petalAt(one).x, one.depth, 0.45);
        }
        if (past > PETAL_REST) petals.splice(n, 1);
      }
      const glows = overMoon || opening || age < arrived;
      warmth = Math.max(0, Math.min(1, warmth + (glows ? dt / 0.35 : -dt / 0.6)));
    };

    const placeMoon = () => {
      const [x, y, radius] = moonAt(width / height / 2, 1 - waterline);
      // The closing lake has none: its words stand in the middle of the sky
      moonNow = [x, y, MOON && headlineRef ? radius : 0];
      gl.uniform4f(uMoon, x, y, moonNow[2], radius);
      gl.uniform1f(uVisit, visit);
      // Its pearl passes into the pearl of the visit, without turning white in between
      gl.uniform1f(uWarmth, ease(0, 1, warmth) * (1 - visit));
      const [hx, hy, long, climb, light] = changEAt(clock - flownAt);
      gl.uniform4f(uFlier, hx, hy, long, climb);
      gl.uniform1f(uFlying, light);
      const since = clock - flownAt;
      const bend = calm ? 0 : Math.max(-0.35, Math.min(0.35, 1.1 * (climb - climbed)));
      const beat = light > 0 ? (2 * Math.PI * since) / STROKE : 0;
      // The cloth streams harder when a stroke carries her on
      const stream = 1 + 0.22 * Math.cos(beat);
      gl.uniform3f(uPose, beat, stream, bend);
      const [rx, ry, size, turned, from, next, between, seen] = hareAt(since);
      gl.uniform4f(uHare, rx, ry, size, turned);
      gl.uniform4f(uLeap, from, next, between, seen);
      // The lanterns around each as one light, which passes from one to the next without a jump
      const emberAt = (ox: number, oy: number, reach: number) => {
        let sum = 0;
        let ex = 0;
        let ey = 0;
        for (const all of [positions, releasedAt])
          for (let n = 0; n < all.length; n += 4) {
            const away = Math.hypot(all[n] - ox, all[n + 1] - oy) / reach;
            const weight = Math.min(1, all[n + 3]) * Math.exp(-away * away);
            sum += weight;
            ex += weight * all[n];
            ey += weight * all[n + 1];
          }
        return sum ? [ex / sum, ey / sum, Math.min(1, 1.4 * sum)] : [0, 0, 0];
      };
      if (light > 0 || seen > 0)
        gl.uniform3fv(uEmber, [...emberAt(hx, hy, 0.6 * long + 0.05), ...emberAt(rx, ry, 0.12)]);
      shedAt.fill(0);
      petals.forEach((one, n) => {
        const { x: px, y: py, turn, light: shown, lies } = petalAt(one);
        shedAt.set([px, py, turn, shown], n * 4);
        shedRestAt.set([lies, -one.depth], n * 2);
      });
      gl.uniform2fv(uShedRest, shedRestAt);
      gl.uniform4fv(uShed, shedAt);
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
      const light = ease(0, 1.2, age) * (1 - ease(STRAY.fall + 1.6, STRAY.fall + STRAY.rest, age));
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
      const { period, paths } = width < 1200 ? narrow : FLIGHTS;
      // The closing lake is lower, and its lanterns would come out smaller than the hero's
      const small = Math.min(1, 0.64 + halfWidth * 0.45) * (headlineRef ? 1 : 1.3);
      paths.forEach(([from, to, start, away], i) => {
        const close = away < 0 && headlineRef;
        const far = close ? away : Math.max(0, away);
        const seed = i + 1;
        const between = (near: number, distant: number) => near + (distant - near) * far;
        const climb = close ? CLOSE.climb : between(NEAR.climb, FAR.climb);
        // At the closing lake those two would run into their neighbours: they set out later
        const later = away < 0 && !headlineRef ? 0.26 : 0;
        const rise = ((clock * PACE) / period + start + later) % 1;
        const low = close ? CLOSE.size[0] : between(NEAR.size[0], FAR.size[0]);
        const high = close ? CLOSE.size[1] : between(NEAR.size[1], FAR.size[1]);
        const cycle = period / PACE;
        const left = (0.98 - rise) * cycle;
        const full = (low + (high - low) * Math.pow(rise, 0.75)) * small;
        const lane = from + (to - from) * ease(0.2, 0.95, rise);
        // Where the name fills the width, it is let go on the slope above the letters
        const behind =
          headlineRef &&
          width < 1200 &&
          Math.min(Math.abs(from), Math.abs(to)) * halfWidth < nameHalf + 0.75 * full;
        const foot = behind ? nameTop + 0.014 : 0.012;
        const z =
          full *
          (close ? 1 : awaySize(left)) *
          // It lights up as a spark and opens: at full size, half lit, it is a dark ghost
          (close ? 1 : 0.25 + 0.75 * ease(0, behind ? 7 : 5, rise * cycle));
        const y = foot + z + rise * ((sky - 0.14) * climb - full - foot + 0.012);
        let x = lane * halfWidth + Math.sin(clock * PACE * SWAY + seed * 2.4) * z * 0.35;
        // In front of a tower a lantern looks stuck to it: the lanes part around
        // one, each lantern keeping to the side it set out on
        for (const tower of towers) {
          const reach = Math.min(0.14, halfWidth - Math.abs(tower.x) - 0.012);
          const gap = Math.min(
            reach,
            tower.half + 0.7 * z + 0.004 + 0.5 * PARALLAX * (1 - 0.5 * far)
          );
          const side = from * halfWidth < tower.x ? -1 : 1;
          const off = Math.max(0, side * (x - tower.x));
          if (off < reach) x = tower.x + side * (gap + off * (1 - gap / reach));
        }
        const edge = halfWidth - 0.7 * z;
        x = close
          ? Math.sign(from) *
              (halfWidth +
                z * (1.1 - 1.45 * ease(0, 0.35, rise) + 2 * ease(sky - 0.13, sky - 0.03, y + z))) +
            slide(far)
          : Math.max(-edge, Math.min(edge, x + slide(far)));
        // The closing words stand in the middle: a lane that comes near them stays empty.
        // Fading beside them, a lantern hung there half lit for a minute
        const inner = Math.min(Math.abs(from), Math.abs(to)) * halfWidth * height;
        const words = headlineRef || phone || inner > 265 ? 1 : 0;
        // They light up at the water and pass behind the name at full strength: one that
        // lights up above it hangs there as a dark ghost
        const light =
          words * ease(0, 0.8, rise * cycle) * (close ? 1 : ease(0, 0.7 * AWAY.fade, left));
        const flicker =
          1 +
          Math.sin(clock * (1.7 + chance(seed + 9)) + seed * 7) * 0.05 +
          Math.sin(clock * (5.1 + chance(seed + 3)) + seed * 3) * 0.025;
        positions.set(
          [x + wakeOf(i).x, y + z * liftOf(i) + wakeOf(i).y, z, light * flicker * heatOf(i)],
          i * 4
        );
        airAt[i] = far;
      });
      positions.fill(0, paths.length * 4);
      placeReleased();
      placeStray();
      ringsAt.fill(0);
      drops.forEach(({ x, depth, born, strength }, n) =>
        ringsAt.set([x, depth, clock - born, strength], n * 4)
      );
      sparksAt.fill(0);
      sparks.forEach(({ x, y, z, born, far, eye: then }, n) =>
        sparksAt.set([x + slide(far, then), y, z, clock - born], n * 4)
      );
      gl.uniform4fv(uSparks, sparksAt);
      gl.uniform1f(uSparking, sparks.length);
      gl.uniform1fv(uAfloat, afloat);
      gl.uniform4fv(uRings, ringsAt);
      gl.uniform2f(uTouched, slots.some(Boolean) ? 1 : 0, drops.length);
      gl.uniform2f(uPagodaLamps, ...lampsOf(0));
      gl.uniform2f(uPavilionLamps, ...lampsOf(1));
      gl.uniform1f(uTime, clock);
      gl.uniform1f(uPainted, ease(0, 1, clock - paintedAt));
      gl.uniform4fv(uLanterns, places);
      gl.uniform1fv(uAir, airs);
      // The distant ones first, into a picture of their own
      const swarm = headlineRef
        ? phone
          ? SWARM.phone
          : width < 1200
            ? SWARM.tablet
            : SWARM.desktop
        : phone
          ? SWARM.closingPhone
          : SWARM.closing;
      drawSwarm(swarm, {
        size: [canvas.width, canvas.height],
        shore: waterline,
        time: clock,
        eye,
        span: spanOf(),
        moon: moonNow,
        moonRest: moonNow,
        words: headlineRef ? 0 : 285 / height,
        name: [nameHalf, nameTop],
        poke: [poked.x, poked.y, flame(clock - poked.born)],
      });
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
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
      const inkHalf = Math.max(font.actualBoundingBoxLeft, font.actualBoundingBoxRight);
      const inkTop = font.actualBoundingBoxAscent;
      const boxWidth = 2 * inkHalf + fontSize * 0.1;
      const boxHeight = inkTop + fontSize * 0.05;
      // Powers of two allow mipmaps, which blur the reflection with depth
      sheet.width = 1024;
      sheet.height = 256;
      ctx.scale(sheet.width / boxWidth, sheet.height / boxHeight);
      lettering();
      ctx.fillText(text, boxWidth / 2, boxHeight);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.uniform4f(uBox, -boxWidth / 2 / height, 0, boxWidth / height, boxHeight / height);
      // The letters stand in the water at their baseline, not at the box's edge
      const baseline =
        (headline.offsetHeight + font.fontBoundingBoxDescent - font.fontBoundingBoxAscent) / 2;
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
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.activeTexture(gl.TEXTURE0);
          resolve();
        };
        picture.src = source;
      });
    if (MOON && headlineRef) show(MOON_PICTURE, gl.TEXTURE1).then(wake, () => {});

    show(LANTERN_PICTURE, gl.TEXTURE3).then(
      () => {
        paintedAt = clock;
        wake();
      },
      () => {}
    );

    let goddess: Promise<void> | null = null;
    let failedAt = -Infinity;
    const fetchGoddess = () => {
      goddess ??= show(GODDESS_PICTURE, gl.TEXTURE2).then(
        () => {
          goddessReady = true;
        },
        () => {
          goddess = null;
          failedAt = performance.now();
        }
      );
      return goddess;
    };
    // A finger gives no warning before it touches, so there the picture comes early
    const early =
      touchOnly && headlineRef ? setTimeout(() => !disposed && fetchGoddess(), 4000) : undefined;
    const touchMoon = async () => {
      // On her way she is not called again
      if (opening || clock - flownAt < flightTime() + HARE.behind) return;
      // The moon glows at once, since a finger could not make it glow before
      opening = true;
      wake();
      await fetchGoddess();
      // It may have joined a failing load that the pointer had started
      if (!goddessReady) await fetchGoddess();
      opening = false;
      if (disposed || !goddessReady) return;
      flownAt = clock;
      shedNext = clock + 0.9;
      ringNext = clock;
      landed = 0;
      climbed = 0;
      moonFound = true;
      // A petal that is already falling may finish
      if (clock < strayBorn) strayBorn = Infinity;
      wake();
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
      const oldest = (some: Released[]) => some.reduce((a, b) => (b.born < a.born ? b : a));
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
        eye,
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
          eye,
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
        inSky: !link && y > nameTop + 0.02,
        onMoon: !link && moonNow[2] > 0 && Math.hypot(x - moonNow[0], y - moonNow[1]) < reach,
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
        const one = woken[spot.tower];
        Object.assign(one, {
          at: one.light > 0.05 ? clock - 6 * WAKE.storey : clock,
          by: WAKE,
        });
      } else if (spot.inSky) {
        poked = { x: spot.x, y: -spot.depth, born: clock };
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
        spot.onMoon || spot.onWater || spot.lantern !== null || spot.tower >= 0 ? "pointer" : "";
      // A finger does not hover, and would leave the moon lit
      overMoon = spot.onMoon && event.pointerType !== "touch";
      // Near lanterns slide past the far ones, as when one leans aside to look. A hand that
      // plays with the water leaves them alone
      if (spot.depth >= 0) eyeWanted = eyeLeaning;
      else if (!calm && event.pointerType !== "touch")
        eyeWanted = Math.max(-1, Math.min(1, spot.x / (width / height / 2)));
      if (spot.onMoon && performance.now() - failedAt > 10000) fetchGoddess();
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
      gl.uniform1f(uSpan, spanOf());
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
      onVisit?.(false);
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
