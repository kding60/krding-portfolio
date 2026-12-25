---
name: Kevin Ding, lanterns over a night lake
description: A quiet night scene with a handwritten name, then large project screenshots on dark stages.
colors:
  ground: "#060a13"
  surface: "#0e1524"
  rule: "#25304a"
  ink: "#ebeff7"
  ink-muted: "#9ba8c0"
  lantern: "#e8b777"
typography:
  signature:
    fontFamily: "Italianno, cursive"
    fontSize: "clamp(5rem, min(25vw, 29svh), 17rem)"
    fontWeight: 400
    lineHeight: 0.8
  display:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "3.75rem"
    fontWeight: 400
    lineHeight: 1.0
  title:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "1.75rem"
    fontWeight: 400
    lineHeight: 1.25
  body:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.625
rounded:
  stage: "20px"
  screenshot: "10px"
  button: "9999px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
    rounded: "{rounded.button}"
    padding: "10px 20px"
  button-primary-hover:
    backgroundColor: "{colors.lantern}"
    textColor: "{colors.ground}"
---

# Design System: Kevin Ding, lanterns over a night lake

## Overview

The page opens on a lake at night. The name stands on the shoreline and is mirrored in the water while paper lanterns rise. Everything after it is quiet: large real screenshots, short text and a lot of dark space. The page ends back at the lake.

The scene is the one bold element. Nothing else on the page competes with it.

## Colors

- **Ground** (`#060a13`) is the page background, and the scene fades into it.
- **Ink** (`#ebeff7`) and **muted ink** (`#9ba8c0`) carry all text.
- **Rule** (`#25304a`) and **surface** (`#0e1524`) are for lines and raised areas.
- **Lantern** (`#e8b777`) is the only warm interface colour. It marks what can be opened or is selected, and keyboard focus.
- Each project's stage has its own dark tint, taken from that app (`src/lib/projects.ts`).

## Typography

- **Italianno** is a signature: only for the name, in the hero and the header.
- **Cormorant Garamond** is for headings.
- **Hanken Grotesk** is for all other text, including the introduction.
- No all-caps labels and no small label above a heading.

## The scene (`src/components/NightLake.tsx`)

- A WebGL fragment shader draws the sky, moon, ridges, water, lanterns and the name's reflection.
- **Night, not dusk.** The top of the sky is close to the ground colour and the glow belongs to the horizon. The moon is a quiet detail with a clear rim and must not light up one patch of sky.
- **Lanterns** are paper boxes with round shoulders and a square opening, about 1.3 times as tall as wide. No two are quite alike. A full dome reads as a light bulb, and a flat top as a lampshade.
  - They rise in three flights with periods of 2 : 3 : 4, spaced so that they stay apart and seldom pass in front of a tower, where a lantern looks stuck to it. Lanterns of one side do not climb in a straight column. Check the whole cycle again after changing a size, lane or period.
  - Phones have their own, smaller set (`PHONE_FLIGHTS`): closer in size and balanced left and right. Under the closing words they keep to the sides (`PHONE_CLOSING_FLIGHTS`).
- On a narrow screen the valley is drawn closer together (`span`), so that its layered sides stay in view.
- **Towers.** A pagoda on the left shore and a low pavilion on the right, small, soft and half hidden by trees. Lamplight comes from the windows and fades under the eaves; no glowing outlines and no evenly striped windows, which look drawn. Beside a wide name there is only room for the pagoda, on a rise above it. The closing lake has them too, except on phones.
- **Shoreline.** Mist drifts in patches and the banks meet the water unevenly, so no straight bright line runs across the page.
- Lantern reflections are short streaks at the lantern's mirrored height. This length was picked over a taller and a shorter one in blind reviews: do not shorten it further.
- The towers' reflections move less than the hills', or their small windows break into scribbles.
- The reflection of the name is drawn from the heading's own font, and drawn again when that font changes.
- It paints at 30 frames a second at most, at no more than 1.5 pixels per CSS pixel, and stops when it is off screen, in a hidden tab or behind the screenshot viewer.
- With reduced motion the scene is still. Without WebGL a CSS gradient takes its place.

## Projects

- Each project has a full-width stage. App windows are shown whole and centred, menu bar popovers side by side, and the game edge to edge.
- Tabs switch screenshots, and clicking one opens the viewer (arrow keys to move, Escape to close).
- Screenshots are WebP and load when they come near the screen.

## Motion

- On arrival the name fades in, then the introduction. Apart from the scene, everything else moves only in answer to the visitor.

## Icon and link preview

- `src/app/icon.svg` is one lantern on a night-blue square that fills the whole canvas, because transparent corners show as a white border. `favicon.ico` and `apple-icon.png` are made from it.
- `src/app/opengraph-image.jpg` is a 1200x630 capture of the hero. Take it again when the hero changes.
