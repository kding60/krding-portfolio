export interface Shot {
  id: string;
  label: string;
  src: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
}

export interface Project {
  id: string;
  name: string;
  summary: string;
  detail: string;
  builtWith: string;
  links: { label: string; href: string }[];
  /** window: one whole screenshot centred on the stage. popovers: all shots side by side. full: edge to edge. */
  layout: "window" | "popovers" | "full";
  stage: string;
  /** The app's colour, as a faint light around its stage. */
  glow: string;
  shots: Shot[];
}

/** Smaller copies for smaller screens, made by scripts/resize_shots.sh. */
export const smallerShots = ({ src, width }: Shot) =>
  [900, 1200]
    .map((w) => `${src.replace(".webp", `-${w}.webp`)} ${w}w`)
    .concat(`${src} ${width}w`)
    .join(", ");

export const PROJECTS: Project[] = [
  {
    id: "kibako",
    name: "Kibako",
    summary:
      "A second brain that lives in an Obsidian vault. Plain Markdown notes open as recipes, people, books and study cards.",
    detail:
      "There is no database and no account: the notes are the only copy. AI assistants file new ones through a small MCP server, and their changes to existing notes wait for approval. Each kind of note is one file that names its fields and sections.",
    builtWith: "TypeScript, React, Tailwind CSS, the Obsidian API, MCP, Zod and Vitest",
    links: [{ label: "View on GitHub", href: "https://github.com/kding60/kibako" }],
    layout: "window",
    stage: "bg-[radial-gradient(120%_90%_at_50%_0%,#2e251c_0%,#1c1813_55%,#13110e_100%)]",
    glow: "rgba(150, 104, 58, 0.15)",
    shots: [
      {
        id: "recipes",
        label: "Recipe cards",
        src: "/images/kibako/recipes.webp",
        alt: "Kibako recipe cards in an Obsidian vault",
        caption: "Markdown notes drawn as cards, with sorting, grouping and filters.",
        width: 1604,
        height: 1410,
      },
      {
        id: "cooking",
        label: "Cooking mode",
        src: "/images/kibako/cooking.webp",
        alt: "A Kibako recipe page in cooking mode",
        caption:
          "Ingredients scale with the servings, and the screen stays on while you tick off steps.",
        width: 1604,
        height: 1594,
      },
      {
        id: "suggestions",
        label: "AI suggestions",
        src: "/images/kibako/suggestions.webp",
        alt: "Changes suggested by ChatGPT and Claude, waiting for approval in Kibako",
        caption:
          "Each proposed change shows the text now and the text suggested, to approve or reject.",
        width: 1604,
        height: 1233,
      },
    ],
  },
  {
    id: "macpulse",
    name: "MacPulse",
    summary:
      "A native Mac menu bar app that shows how the machine is doing and looks after its battery.",
    detail:
      "Battery updates are event-driven and polling is tied to the open popover, so idle CPU stays near zero. A small helper limits Apple Silicon charging anywhere from 50% to 100%. A safe junk cleaner and a network speed test are built in.",
    builtWith: "Swift 6, SwiftUI, IOKit, CoreWLAN and IOBluetooth",
    links: [
      {
        label: "Download for Mac",
        href: "https://github.com/kding60/MacPulse/releases/latest",
      },
      { label: "Source", href: "https://github.com/kding60/MacPulse" },
    ],
    layout: "popovers",
    stage: "bg-[radial-gradient(110%_100%_at_50%_0%,#2a2640_0%,#1a1829_55%,#11101a_100%)]",
    glow: "rgba(104, 88, 190, 0.17)",
    shots: [
      {
        id: "overview",
        label: "Overview",
        src: "/images/macpulse/overview.webp",
        alt: "MacPulse overview of storage, memory, battery, CPU, Wi‑Fi and devices",
        caption: "Storage, memory, battery, CPU, Wi‑Fi and Bluetooth devices at a glance.",
        width: 800,
        height: 1040,
      },
      {
        id: "battery",
        label: "Charge limiter",
        src: "/images/macpulse/battery.webp",
        alt: "MacPulse battery detail with the charge limiter",
        caption: "Battery health and cycles, with a charge limit you set on a slider.",
        width: 800,
        height: 1040,
      },
      {
        id: "cpu",
        label: "CPU",
        src: "/images/macpulse/cpu.webp",
        alt: "MacPulse CPU detail with the busiest apps",
        caption: "Live load, die temperature, and the busiest apps with a button to quit them.",
        width: 800,
        height: 966,
      },
    ],
  },
  {
    id: "stress",
    name: "StressAlpha",
    summary:
      "Stress-test the earnings behind 521 stocks: change the assumptions and watch the valuation move.",
    detail:
      "SEC EDGAR and market data stream from the server and are cached in the browser, so changing the discount rate, margins or supply-chain links needs no round trip. Reports live in a hybrid relational and JSONB schema on Neon, tested in CI against throwaway database branches.",
    builtWith: "Next.js, React, TypeScript, TanStack Query, PostgreSQL and Drizzle ORM",
    links: [
      { label: "Open the app", href: "https://stressalpha.vercel.app" },
      { label: "Source", href: "https://github.com/kding60/stress-alpha" },
    ],
    layout: "window",
    stage: "bg-[radial-gradient(120%_90%_at_50%_0%,#1b2c31_0%,#121d21_55%,#0d1316_100%)]",
    glow: "rgba(56, 132, 146, 0.15)",
    shots: [
      {
        id: "cockpit",
        label: "Cockpit",
        src: "/images/stress-alpha/cockpit-preview.webp",
        alt: "StressAlpha valuation and scenario cockpit",
        caption: "Bull, base and panic scenarios beside the company's valuation.",
        width: 1600,
        height: 963,
      },
      {
        id: "screener",
        label: "Screener",
        src: "/images/stress-alpha/screener-preview.webp",
        alt: "StressAlpha stock screener",
        caption: "The whole universe of stocks, screened side by side.",
        width: 1600,
        height: 963,
      },
      {
        id: "memo",
        label: "Investment memo",
        src: "/images/stress-alpha/memo-preview.webp",
        alt: "StressAlpha investment committee memo",
        caption: "A printable investment memo with a 30-point check of the fundamentals.",
        width: 1600,
        height: 963,
      },
    ],
  },
  {
    id: "poke",
    name: "PokéBastion TD",
    summary:
      "A roguelike tower defense game in the browser, where the walls you build decide the path enemies take.",
    detail:
      "Enemies find their own way across an open 28×18 grid. Put a wall in front of them and they walk around it, or break through when the detour is too long. There are 68 playable Pokémon in 30 evolution lines, and you can move them mid-wave. A deterministic simulation keeps it testable.",
    builtWith: "TypeScript, Phaser 3, Vite, HTML5 Canvas, Vitest and Playwright",
    links: [
      { label: "Play in the browser", href: "https://kding60.github.io/pokebastion/" },
      { label: "Source", href: "https://github.com/kding60/pokebastion" },
    ],
    layout: "full",
    stage: "bg-[#16301f]",
    glow: "rgba(70, 150, 88, 0.13)",
    shots: [
      {
        id: "combat",
        label: "Wave combat",
        src: "/images/pokebastion/combat.webp",
        alt: "PokéBastion TD wave combat on the open grid",
        caption: "A wave finds its way around the walls and towers.",
        width: 1600,
        height: 900,
      },
      {
        id: "prep",
        label: "Maze building",
        src: "/images/pokebastion/prep.webp",
        alt: "PokéBastion TD prep phase with a path preview",
        caption: "Between waves, the path preview updates with every wall.",
        width: 1600,
        height: 900,
      },
      {
        id: "draft",
        label: "Draft",
        src: "/images/pokebastion/draft.webp",
        alt: "PokéBastion TD unit draft",
        caption: "Draft a starter, then build around its evolutions.",
        width: 1600,
        height: 900,
      },
    ],
  },
];
