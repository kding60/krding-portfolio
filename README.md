<p align="center">
  <a href="https://krding.com">
    <img src="docs/lake.webp" width="960" alt="A lake at night. A pagoda lights up, two paper lanterns are let go on the water, and another one flares when it is clicked." />
  </a>
</p>

# krding.com

My portfolio. It opens on a lake at night, and you can play with it. Below the lake are my experience and four projects.

**[Visit the site](https://krding.com)**

## Things to try

- Click the water to light a lantern.
- Click a lantern that is already in the sky.
- Click the pagoda.
- Trail your pointer across the water.
- Touch the moon.
- Build walls in the PokéBastion maze, and see how long you can keep Rattata from the Pokémon Center.

## How it's made

- **Next.js and React**, exported as a static site and hosted on GitHub Pages.
- **The lake is one WebGL shader**, written by hand and drawn without a 3D library: [`NightLake.tsx`](src/components/NightLake.tsx).
- **The lanterns' paths were searched by a script**, so any two stay well apart and the sky stays evenly filled on phones, tablets and wide screens.
- **The maze uses the game's own pathfinding**: [`maze.ts`](src/lib/maze.ts). It loads only when you open it.

The reasons behind the look are in [`DESIGN.md`](DESIGN.md).

## Run it

You need Node 22 and pnpm.

```sh
pnpm install
pnpm dev     # http://localhost:3030
pnpm test
```

## Credits

- The moon is made from the map in [NASA's CGI Moon Kit](https://svs.gsfc.nasa.gov/4720).
- Rattata is by Chunsoft, from [PMD Sprite Collab](https://sprites.pmdcollab.org).
- Pokémon belongs to Nintendo, Creatures and GAME FREAK. PokéBastion is a fan project.
