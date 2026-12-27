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
- Each project's stage has its own colour (`src/lib/projects.ts`): slate blue for Kibako, indigo for MacPulse, teal for StressAlpha. All are clearly lighter than the page, down to the bottom edge: with darker tints the panels sank into the night, and the dark app windows into the panels (blind reviews). Kibako's own brown looked muddy around its brown window.

## Typography

- **Italianno** is a signature: only for the name, in the hero and the header.
- **Cormorant Garamond** is for headings.
- **Hanken Grotesk** is for all other text, including the introduction.
- No all-caps labels and no small label above a heading.

## The scene (`src/components/NightLake.tsx`)

- A WebGL fragment shader draws the sky, moon, ridges, water, lanterns and the name's reflection.
- **Night, not dusk.** The top of the sky is close to the ground colour and the glow belongs to the horizon. The moon is a quiet detail with a clear rim and only a thin glow, and must not light up one patch of sky. It is about as wide as the lanterns are tall, 60px in a 900px window and 37px on a phone, where more would crowd the lantern beside it: smaller, it looked like a minor ornament and nobody would think of touching it. Its face is a real one (`public/images/moon.webp`, from NASA's CGI Moon Kit), since drawn patches look blotchy at this size. A few faint stars show high up, away from the moon; more would turn the sky into a pattern.
- **Like a photograph, not a drawing.** The blue is held back (`NIGHT`), mountains have a surface of spurs and gullies that catches the moonlight and sinks into haze, and size falls off with distance. Flat fills with clean outlines read as a cartoon.
- **Lanterns** burn out to a pale yellow near the flame and keep their orange only at the crown and sides. They light up and go out within three seconds, through ember red: a slow fade leaves a brown ghost hanging in the sky. They are paper boxes with round shoulders and a square opening, about 1.3 times as tall as wide. No two are quite alike. A full dome reads as a light bulb, and a flat top as a lampshade.
  - They rise in two flights, medium ones and large ones about a quarter bigger, all at one pace (`PACE`). With two paces the fast ones kept catching up with the slow, and the sky had bunches here and holes there. They are 45 to 80px tall in a 900px window: when the largest were more than twice the smallest, the two looked like different things side by side. Large ones alone looked all equally far away, and the lake flat. There are no small far ones, and one let go on the water does not shrink below a medium one either: the owner did not want any tiny lanterns, which read as dots. About 9 are lit at once on a desktop, on both sides and in the middle when the page opens, 5 on a tablet (`TABLET_FLIGHTS`) and on a phone, besides those from the near water, and the number stays even, so that the sky neither empties nor fills up. They fill the sky evenly at every window size and over the whole cycle, those the lake lets go itself included: the middles of any two are at least two lantern heights apart, no hole in the sky is much bigger than the others, and left and right hold about as many. The owner found loose groups too close together and uneven. The lanes part around the towers, where a lantern would look stuck. Evenly filled does not mean rows: a grid or a rising line looks placed by hand. Those near the middle stay there: two lanes once crossed the sky, up to four times as far sideways as up, and it looked as if the lanterns fled to the edges. Check the whole cycle again after changing a size, lane or period.
  - Phones have their own, smaller set (`PHONE_FLIGHTS`): three of each size, since more would crowd it, balanced left and right, and searched to stay clear of the pagoda. Beside the closing words on a phone or tablet they keep to the sides (`CLOSING_FLIGHTS`), and on a tablet or desktop they fade out where they come close to the words.
- On a narrow screen the valley is drawn closer together (`span`), so that its layered sides stay in view.
- **Towers.** A pagoda on the left shore and a low pavilion on the right, small, soft and half hidden by trees. The pagoda stays under half the height of the mountains, or the valley looks like a model. Lamplight comes from the windows and fades under the eaves; no glowing outlines and no evenly striped windows, which look drawn. They stand on the bank, higher in a wider scene, with haze behind them: against bare rock only the windows show. Beside a wide name there is only room for the pagoda, on a rise above it. The closing lake has them too, except on phones. It has no moon.
- **Woods** are stands of spires and round crowns of uneven height, in two rows with air between them, and the crowns down the slope catch a trace of moonlight. Rows of even triangles read as a saw blade.
- **Shoreline.** Mist drifts in patches and the banks meet the water unevenly, so no straight bright line runs across the page.
- Lantern reflections are short streaks at the lantern's mirrored height. This length was picked over a taller and a shorter one in blind reviews: do not shorten it further.
- The towers' reflections move less than the hills', or their small windows break into scribbles.
- The reflection of the name is drawn from the heading's own font, and drawn again when that font changes.
- It paints at 30 frames a second at most, at no more than 1.5 pixels per CSS pixel, and stops when it is off screen, in a hidden tab or behind the screenshot viewer.
- Where the browser can, the shader compiles beside the page and not in its way, and the lake fades in when it is ready. The closing lake is prepared only when the visitor comes near it.
- In the hero a still picture of the empty valley (`public/images/lake-wide.webp`, and `lake-tall.webp` for upright windows) is there first, and the lanterns, moon and towers light up over it. Take it again with `scripts/capture_lake.mjs` when the landscape changes, or the two no longer meet.
- Without WebGL the still picture stays, and the gradient at the closing lake.

### What visitors can do with it

- **Touch a lantern or a tower.** A lantern flares for three seconds: its flame leaps up and flutters, light fills the paper to the crown, the warm air lifts it by about half its height, and eleven sparks drip from the open bottom, drift down and go out one by one. They fall because the paper closes the flame in from above; rising ones looked like a spell. It sinks back slowly. With reduced motion it only brightens. No burst, ring or sound: it is a flame that caught some air. A tower's lamps light from the ground up, stay for seven seconds and dim.
- **Release a lantern.** A click or tap on the water lights one there. It floats up over the lake, gets smaller as the wind takes it away, and goes out after about 100 seconds. It rises only a little faster than the near ones, or it looks like a different kind of thing. At most ten are up at once, five on a phone; the oldest goes out to make room. With six, a few quick clicks already put out the first ones, which looked like a mistake; twelve, or seven on a phone, crowd the words. No message explains the limit. The wind parts them from other lanterns, the moon and the towers, and at the closing lake leans them away from the words. It never moves them faster sideways than they rise, or they slide over the water; one let go right below the words passes behind them. A phone shows little of the near water, so there it starts out larger than its place would make it. They pass behind the name at full strength, since a dimmed one is a brown ghost.
- **The lake lets lanterns go too** (`OWN`): in the hero one rises from the near water about every 49 seconds on a desktop and a tablet, left and right in turn, and one is on its way when the page opens. They share the cycle of the others, so their places were searched together. It gives the empty water depth and shows what a visitor can do. None on a phone, or in a wide window that is almost as tall, where it crowds the name.
- **Ripples.** A pointer trailing over the water leaves small rings, and a released lantern a larger one. Rings bend the reflections and are flattened by distance. They stay faint: the water is dark. On a phone a touch makes stronger ones, or they are too small to notice.
- **Chang'e and the Jade Rabbit** are a surprise, so nothing names them beforehand. Two hints say that the moon is worth a touch: every 20 seconds one pink petal falls from it, meets its reflection, lies flat on the water, drifts a little and fades, until someone has touched the moon, and under the pointer it brightens and turns a little warmer. A finger cannot hover, so there it glows as soon as it is touched. No words, no pulsing ring. Touching the moon brings it closer, it turns to pearl with blue-grey seas, without going white in between (gold over the grey seas looked like mustard, a silver moon looked cold, and a white glow around her looked like a cut-out), and they come into view while a few pink petals fall (golden osmanthus is truer to the legend, but at this size it looked like sparks); it goes back after 14 seconds or at another touch. Near, it is about 220px wide on a desktop and on a phone: any larger on a desktop, it was squeezed between the menu and the name, and lanterns making way for it ran into each other. The moon takes 1.9 seconds to arrive and they appear on its way, so all of it is there after about two and a half: at twice that it felt slow. Their names then curve along the underside of the moon in Cormorant Garamond, the way a coin is lettered; a caption beside it looked out of place. Lanterns pass around the near moon, never over its guests, and its path on the water widens. Their picture was made with Gemini, then cut out of its grey background, warmed to suit the moon, and given a soft shadow. Her scarf is slightly see-through, so the moon shows in it. Faces and fur drawn in code looked like stickers, and parts of old paintings looked stern or did not match: a new picture should be one painting of both. All pictures load only when the pointer reaches the moon, or on a touch screen four seconds after the page, so that a touch is answered at once.
- The closing lake has a "Release a lantern" button, which also makes it possible from the keyboard.
- With reduced motion the lake goes on as usual, since it moves slowly and in small parts. Only the moon must not rush at the viewer: it fades out and comes back at its new size (`moonlight`). Many phones have this setting on, and a still lake looked broken there.

## Between the lakes

- The page between the two lakes is the same night (`.night-air`, `.moonlit` and `.stage-glow` in `src/app/globals.css`): a few very faint stars (`public/images/stars.svg`), wide moonlit air now on the right and then on the left, and each stage's colour as a faint light around it (`glow` in `src/lib/projects.ts`). It is noticed only when it is missing.
- Nothing moves there, and no lanterns or petals: they would compete with the screenshots.

## Projects

- Each project has a full-width stage. App windows are shown whole and centred, menu bar popovers side by side, and the game edge to edge.
- Kibako has one screenshot for each of its features, and only one of them is about cooking: with more, it looked like a recipe app. All of them are the same window (1604×1038, with the sidebar), so that it keeps its size and place from tab to tab.
- PokéBastion has a small maze to play in its last tab (`src/lib/maze.ts`, the game's own pathfinding and art). A line under it says where the art is from: the sprite from PMD Sprite Collab, the ground, trees and Pokémon Center from the game, where they were made with Gemini. Most people scroll past a tab, so this one is a lantern-coloured button until it is open. It stands under the picture: on the screenshot it looked like part of the game. Nothing of the maze loads before it is opened.
- Tabs switch screenshots, and clicking one opens the viewer (arrow keys to move, Escape to close).
- Screenshots are WebP. Each project's first one loads right after the page has, and those behind the other tabs when the project is within a screen of view (`src/lib/warm.ts`), so nobody meets an empty stage. With the browser's data saver on, they load only as they come near. The large ones have smaller copies for smaller screens: run `scripts/resize_shots.sh` after replacing one.

## Experience

- Every part has its title on the left and what belongs to it on the right, down to the tools.
- Each job, and Education as the beginning, has the moon beside it as it stood then: a crescent, a half moon, and for the present job one that is nearly full, but not yet. Read downwards, it wanes back to where things began. Nothing on the page explains it.
- It is the hero's real moon (`public/images/moon-near.webp`), lit from the side by `scripts/make_phases.mjs`. A new job means shifting the phases: keep the latest one short of full.
- The moons stand still until a pointer rests on one, or a finger taps it: then it waxes to full, lit anew from the same photograph (`src/components/PhaseMoon.tsx`), and wanes back afterwards. Nothing is drawn or fetched for it before. They are small and held back, so that the names are read first, and their dark side is almost the night itself (`mix-blend-screen`): a whole disc with a part filled in reads as a progress meter.

## Motion

- On arrival the name fades in, then the introduction, all within a second: slower, and the page seems to load slowly. Apart from the scene, everything else moves only in answer to the visitor.
- The email address is put together only after a click on “Show email”, since bots collect addresses from pages (`src/components/EmailLink.tsx`). The same click lets a lantern go from the lake beside it.
- Links to a place on the page glide there (`src/lib/glide.ts`): 0.8 seconds to Experience, a little more to the projects, with a gentle start and a soft landing. The browser's own smooth scrolling made the screenshots flash by. Any wheel, touch or key stops it, and with reduced motion the page jumps at once.

## Icon and link preview

- `src/app/icon.svg` is one lantern on a night-blue square that fills the whole canvas, because transparent corners show as a white border. `favicon.ico` and `apple-icon.png` are made from it.
- `src/app/opengraph-image.jpg` is a 1200x630 capture of the hero. Take it again when the hero changes, without the navigation, and at a moment when no lantern stands near a tower or is fading.
