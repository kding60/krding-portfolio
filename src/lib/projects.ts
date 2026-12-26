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
  /** The stage's colour, as a faint light around it. */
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
      "There is no database and no account: the notes are the only copy. A chat in the sidebar runs on Claude Code, and other AI assistants connect through a small MCP server. Their changes to existing notes wait for approval. Each kind of note is one file that names its fields and sections.",
    builtWith: "TypeScript, React, Tailwind CSS, the Obsidian API, MCP, Zod and Vitest",
    links: [{ label: "View on GitHub", href: "https://github.com/kding60/kibako" }],
    layout: "window",
    stage: "bg-[radial-gradient(120%_90%_at_50%_0%,#3a4a70_0%,#2a3757_55%,#222d48_100%)]",
    glow: "rgba(84, 112, 176, 0.15)",
    shots: [
      {
        id: "ai",
        label: "Kibako AI",
        src: "/images/kibako/ai.webp",
        alt: "Kibako AI in the right sidebar of an Obsidian vault, answering a question and asking to approve a change",
        caption: "Ask about the notes you have open. It adds to them, and asks before changing what is there.",
        width: 1604,
        height: 1038,
      },
      {
        id: "people",
        label: "People",
        src: "/images/kibako/people.webp",
        alt: "A Kibako page for a friend, with promises, conversations, interests and gift ideas",
        caption: "What you said you'd do, what you talked about, and gift ideas for the next birthday.",
        width: 1604,
        height: 1038,
      },
      {
        id: "shelf",
        label: "Shelf",
        src: "/images/kibako/shelf.webp",
        alt: "The Kibako shelf of books, films, shows, anime and games under their covers",
        caption: "Books, films, shows, anime and games, by what is next and what you have started.",
        width: 1604,
        height: 1038,
      },
      {
        id: "study",
        label: "Study",
        src: "/images/kibako/study.webp",
        alt: "Coding problems in Kibako with difficulty, review dates and stars for how well each is known",
        caption: "Coding problems with review dates and a rating of how well you know each one.",
        width: 1604,
        height: 1038,
      },
      {
        id: "recipes",
        label: "Recipes",
        src: "/images/kibako/recipes.webp",
        alt: "Recipe cards in Kibako with photos, times, calories and ratings",
        caption: "Markdown notes drawn as cards, with sorting, grouping and filters.",
        width: 1604,
        height: 1038,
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
    stage: "bg-[radial-gradient(110%_100%_at_50%_0%,#3e3c72_0%,#2f2e5c_55%,#29284f_100%)]",
    glow: "rgba(98, 92, 200, 0.17)",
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
    stage: "bg-[radial-gradient(120%_90%_at_50%_0%,#1f4a5c_0%,#183a48_55%,#142f3b_100%)]",
    glow: "rgba(56, 132, 156, 0.16)",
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
