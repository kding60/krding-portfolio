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
    fontSize: "clamp(5rem, min(20vw, 23svh), 13.5rem)"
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
- **Hanken Grotesk** is for all other text. The hero has no introduction: the experience right below it says the same, and the lake stays clear.
- No all-caps labels and no small label above a heading.

## The scene (`src/components/NightLake.tsx`)

- A WebGL fragment shader draws the sky, clouds, stars, moon, ridges, water, lanterns and the name's reflection.
- **Night, not dusk.** The top of the sky is close to the ground colour and the glow belongs to the horizon. The moon is a quiet detail with a clear rim and only a thin glow, and must not light up one patch of sky. It is about as wide as a far lantern is tall, 60px in a 900px window and 37px on a phone, where more would crowd the lantern beside it: smaller, it looked like a minor ornament and nobody would think of touching it. Its face is a real one (`public/images/moon.webp`, from NASA's CGI Moon Kit), since drawn patches look blotchy at this size.
- **Clouds** (`clouds`) lie in two flat decks under the moon: fine high veils that hardly move, and below them broken banks that drift about 3px a second in a 900px window, slower than the lanterns rise: when they were faster, the eye went to them. Seen from below, they get smaller, flatter and slower towards the horizon, and that is where the depth of the sky comes from. They are lit from where the moon is: a bank is bright on the side towards it and where it is thin, dark where it is thick, and silver only close to the moon. Their colour stays blue. Smooth noise alone looked like smears of paint, and too many billows like smudges; broad banks with fine edges read as a photograph. They gather in some places and leave others clear, for the stars. They pass before the moon thinly, half through at most, and hardly at all while Chang’e is home. The water mirrors them. They are held soft (`WEATHER`): the lanterns come first, and heavier clouds took the sky from them.
- **Stars** are fine dust, closer together along one wide band from the lower left to the upper right, and a few brighter ones. They fade towards the horizon and around the moon, and go out behind the clouds. The brightness of each differs a lot, or they read as a pattern.
- **Like a photograph, not a drawing.** The night is blue but not a poster's (`NIGHT`): greyer, the lanterns had nothing to shine against, and much bluer looked unnatural. The mountains have a surface of spurs and gullies that catches the moonlight and sinks into haze, and size falls off with distance. Flat fills with clean outlines read as a cartoon.
- **Lanterns** are six panels of mulberry paper on a bamboo hoop, wide at the top, narrow at the flame and rounded at the shoulders, like a real sky lantern. For a day they were straight boxes with frames, ribs and a pointed roof: richer close up, but they looked like palace lanterns that hang from something, and the owner went back to this shape after seeing both side by side. The pictures all around, the turning and the light were kept from them. The plum blossom belongs to the petals that fall from the moon. The paper is pale cream in the lower part, amber in the middle and coral red at the crown, with a small, quiet glow in the air. A wide glow turned the blue sky brown and pulled the eye from the name; paper that was amber all over looked flat.
  - **They are solid.** The shader follows the sight line to the paper (`paperAt`), and through the open bottom to the inside of the far wall. So the panels take the light each in its own way, the opening shows more the higher a lantern hangs, and the painting narrows towards the sides, all by itself. They turn slowly all the way round, once in about a minute and a half, not quite evenly, half of them to the left and half to the right, and they start at the three pictures in turn, or neighbours look like copies. The lower half of the panels glows, not only the spot before the flame, and runs softly into the orange: with a quick change there it looked dipped in paint. The seams are thin lines from the shoulder to the hoop that vanish in the light of the flame: drawn across it, they cut it in two like a cat's eye. A flicker never lets the night through the paper, or a small lantern behind shows as a pale spot. A full dome reads as a light bulb, a flat top as a lampshade and a steep roof as a house, so the roof is low with round shoulders. They are about 1.4 times as tall as wide (seen from a little below): at 1.5 they looked stretched, at 1.3 stubby. Six panels are narrower with an edge towards us, so a turned one is drawn a little wider, or its shape changed from one to the other as it went round.
  - **The painting** is `public/images/lantern-paper.webp` (20 KB, multiplied with the light, so white is bare paper), made by `scripts/paint_lantern.mjs`. There are three pictures: a branch growing up, one hanging in from above, and one reaching in from the side. They look much alike from afar, and that is fine: whatever else was tried turned into a mark that nobody could name. A full moon was a pale blotch at the edge of a lantern, loose petals were specks of dirt, a magpie looked like a thick branch, and bamboo leaves like spiders. The paint pales where a panel turns away, or it ends as a dark chip at the rim. Each has two panels to itself, so that a lantern shows a picture however far it has turned: with two branches and bare paper between them it could only swing to and fro. They run freely across the seams, since framed ones, one to a panel, were too small to read at real size. The sheet is joined between two pictures. The painting is sharp on the near ones and only a breath on the far ones, where it would be a smudge. Folded facets like a gem and a twisted silk one were tried too: the first looked like a computer model, the second had nothing to discover up close.
  - **Coming and going.** A half lit lantern at full size is a brown ghost, and visitors see it at once. So each lights up as a spark and opens within five seconds, and before it goes out it flies on for 15 seconds until it is less than half as large, still bright, and only then shrinks to a spark and is gone (`AWAY`). While it fades, the sky shows through it sooner than its light goes. On a narrow screen those whose way crosses the name are let go right above the letters. A large one stops about a sixth of the window below the top.
  - **The swarm** (`SWARM`): behind a few large ones hangs a deep field of ever smaller ones, 78 on a desktop, 50 on a tablet, 30 on a phone, from about 45px tall down to specks of 2px. It is what makes the sky deep. They come up from behind the farthest ridge, as if let go all over the country beyond, grow a little as they rise, and the farther ones are redder, dimmer, slower, lower and closer to the pass. The nearest climb to about the height of the moon, the specks a good way above the ridge: when those went out right behind it, they lay in one flat band with an empty sky above. Most are tiny and only a few are half as large as the big ones: with more of those, three or four hung in a heap over the name, which the owner found cluttered. They lean a little with the wind, and the seeds were searched over five minutes for the fewest that touch or crowd. The top of the sky stays calm, and none comes up right behind the letters. They have the shape of the large ones, simpler, or the two look like different things. A few tiny lanterns among large ones had read as dots: they need to be many, with every size in between. They stay clear of the moon, and come and go like the large ones; the specks simply fade. Each is brightest at the flame, darker at the sides, and has a breath of light close around it, no wider than itself: flat orange with a hard edge looked like a cut-out. The specks are golden points of light and not red dots. On the water they leave only a faint golden shimmer. At the closing lake they stand to both sides of the words, and on a phone there are none. They are points drawn into a small picture of the sky, so their number costs almost nothing. A click in the sky makes those around it flare up for a moment.
  - The large ones, six on a desktop and four on a tablet or phone, keep to the sides. On a desktop none passes behind the name; on a narrow screen, where the name reaches almost from edge to edge, one or two still do. The two at the edges of the window count among them. What follows was found when there were twelve and no swarm, and still holds for them.
  - They hang at every distance from near to far (the last number of each path), and all rise at one pace (`PACE`): with two paces the fast ones kept catching up with the slow, and the sky had bunches here and holes there. Alike in sharpness, brightness and view, they looked pasted on one flat plane. The nearest are less than twice as large as the farthest (about 50 to 100px in a 900px window), and four other things tell the distance. **Air:** far ones are softer, redder and dimmer, with less detail in the paper. **Viewpoint:** the higher a lantern hangs, the more one looks up into it, so its square opening widens from a thin line at the horizon. **Neighbours** differ in distance where they can. **Parallax:** when the pointer moves across, near ones slide up to 23px to either side of their place, far ones half as far, the small ones less the smaller they are, and the specks stay (`PARALLAX`), those let go on the water too. Only a pointer in the sky does this: the owner moved over the water to make ripples, and the lanterns kept going left and right. It should be felt first and found by whoever sweeps the sky: at 14px and half the speed most of it came after the hand had stopped, and nobody would have linked the two. It holds when the pointer leaves the sky. Not on touch, and not with reduced motion. On a wide screen one or two more pass right before the viewer at the side edges of the hero (`CLOSE`), up to 170px tall and partly outside the picture. They are sharp: a slight blur looked like a low resolution and not like a lens (blind reviews). They drift in from the side and leave over the top, faster than the others, so that they never light up or go out in view. One let go on the water passes through the same air as it leaves. Six are lit at once on a desktop, four on a tablet (`TABLET_FLIGHTS`) and four on a phone, besides those from the near water, and the number stays even, so that the sky neither empties nor fills up. They fill the sky evenly at every window size and over the whole cycle, those the lake lets go itself included: no two ever overlap and most stay two lantern heights apart, no hole in the sky is much bigger than the others, and left and right hold about as many. The owner found loose groups too close together and uneven. The lanes part around the towers, where a lantern would look stuck. Evenly filled does not mean rows: a grid or a rising line looks placed by hand. Those near the middle stay there: two lanes once crossed the sky, up to four times as far sideways as up, and it looked as if the lanterns fled to the edges. Check the whole cycle again after changing a size, lane or period.
  - Phones have their own set (`PHONE_FLIGHTS`): four, since more would crowd it, balanced left and right, and searched to stay clear of the pagoda. Beside the closing words on a phone or tablet they keep to the sides (`CLOSING_FLIGHTS`), and on a tablet or desktop the lanes that come close to the words stay empty.
- On a narrow screen the valley is drawn closer together (`span`), so that its layered sides stay in view.
- **Towers.** A pagoda on the left shore and a low pavilion on the right, small, soft and half hidden by trees. The pagoda stays under half the height of the mountains, or the valley looks like a model. Lamplight comes from the windows and fades under the eaves; no glowing outlines and no evenly striped windows, which look drawn. Three seconds after the lake appears, before most visitors scroll on, and every 45 seconds from then, one of them lights up by itself, floor by floor, in turn, and dims again (`OWN_WAKE`), slower and softer than when it is touched. Always lit, they would pull the eye from the name, and a touch would change nothing. They stand on the bank, higher in a wider scene, with haze behind them: against bare rock only the windows show. Beside a wide name there is only room for the pagoda, on a rise above it. The closing lake has them too, except on phones. It has no moon.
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
- **Chang'e and the Jade Rabbit** are a surprise, so nothing names them beforehand. Two hints say that the moon is worth a touch: every 20 seconds one pink petal falls from it, meets its reflection, lies flat on the water, drifts a little and fades, until someone has touched the moon, and under the pointer it brightens and turns a little warmer. A finger cannot hover, so there it glows as soon as it is touched. No words, no pulsing ring. Touching the moon calls her, as in the legend, in which she flies to the moon: she comes in from the left, sweeps low over the name, leaves a trail of petals and gets smaller until she hangs before the moon, a dark shape against the disc (`changEAt`). The rabbit leaps after her (`hareAt`), about its own length behind her hem, since farther back it seemed to fly alone. Near the moon it falls back a little, so that the two are not on the disc together for long, and it is seen on the moon last, where people look for it. It takes 11.4 seconds on a desktop and 8.9 on a phone. Then the moon turns to pearl for six seconds, and nothing is written beside it: the owner tried her name in eight letterings and found that the flight needs none. Only screen readers are told who came. She only ever flies to the right: a flat picture that turns round looks like paper. The water shows a faint, broken image of her. Before this the moon came closer with the two standing on it, and the lanterns slid aside to make room, which looked out of place next to their slow climb.
  - **Her picture** (`public/images/change-flying.webp`) was painted by Gemini in Antigravity on a green ground, then the same painting again without the scarves and without the hair. They match to the pixel, so the differences are layers: body, scarves, hair, and in the last row three poses of the rabbit. The shader moves each in its own time (`changE`): slow strokes of the reaching arm, the head a little later, then hem, hair and scarves. More painted frames of her would not match each other, and her face would flicker. The two scarves are looked up separately, or they tear where they meet.
  - **The scene notices them.** The side towards the moon is brighter, lanterns throw warm light on them (`ember`), and swing aside, bob and burn up a little as she passes (`stir`). Rings run over the water below her, and petals fly up where the rabbit comes down. Every petal, hers and the rabbit's, falls all the way to the water like the one from the moon (`petalAt`, `falling`): it meets its reflection, lies flat for a few seconds and fades there. They used to fade in the air after five seconds, which looked cut short. So a trail of them is still drifting over the lake when she is home. Every other one makes a ring as it lands.
  - It loads only when the pointer reaches the moon, or on a touch screen four seconds after the page, so that a touch is answered at once.
- The closing lake has a "Release a lantern" button, which also makes it possible from the keyboard.
- With reduced motion the lake goes on as usual, since it moves slowly and in small parts. Only Chang'e does not cross the sky: she fades in halfway, stays a moment and fades out. Many phones have this setting on, and a still lake looked broken there.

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

- On arrival the name fades in, then on a phone the links, all within a second: slower, and the page seems to load slowly. Apart from the scene, everything else moves only in answer to the visitor.
- The email address is put together only after a click on “Show email”, since bots collect addresses from pages (`src/components/EmailLink.tsx`). The same click lets a lantern go from the lake beside it.
- Links to a place on the page glide there (`src/lib/glide.ts`): 0.8 seconds to Experience, a little more to the projects, with a gentle start and a soft landing. The browser's own smooth scrolling made the screenshots flash by. Any wheel, touch or key stops it, and with reduced motion the page jumps at once.

## Icon and link preview

- `src/app/icon.svg` is one lantern on a night-blue square that fills the whole canvas, because transparent corners show as a white border. `favicon.ico` and `apple-icon.png` are made from it.
- `src/app/opengraph-image.jpg` is a 1200x630 capture of the hero. Take it again with `scripts/capture_preview.mjs` when the hero changes: it leaves out the navigation, and stops at a moment when the large lantern at the right edge is well in view, so that its painting shows, and no lantern hides a tower or is fading. Like the hero, it shows only the name: what he does is in the title and description that go with it.
