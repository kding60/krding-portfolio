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
  /** A small maze to play, as the last tab (src/components/MazeStage.tsx). */
  maze?: { label: string };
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
      "An Obsidian plugin that gives recipes, people, books and study notes their own pages, all saved as Markdown files.",
    detail:
      "There’s no database and no account, just your Markdown files. You can chat with your notes in the sidebar, which runs on Claude Code, or connect other AI assistants through a small MCP server. They check with you before changing anything you’ve written. Want a new kind of note? Describe it in one file.",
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
        caption: "Ask questions about the notes you have open, or tell it what to add.",
        width: 1604,
        height: 1038,
      },
      {
        id: "people",
        label: "People",
        src: "/images/kibako/people.webp",
        alt: "A Kibako page for a friend, with promises, conversations, interests and gift ideas",
        caption: "Remember what you talked about, what you promised, and what to give them next birthday.",
        width: 1604,
        height: 1038,
      },
      {
        id: "shelf",
        label: "Shelf",
        src: "/images/kibako/shelf.webp",
        alt: "The Kibako shelf of books, films, shows, anime and games under their covers",
        caption: "Keep track of what you’re reading, watching and playing, and pick what’s next.",
        width: 1604,
        height: 1038,
      },
      {
        id: "study",
        label: "Study",
        src: "/images/kibako/study.webp",
        alt: "Coding problems in Kibako with difficulty, review dates and stars for how well each is known",
        caption: "Rate how well you know each coding problem, and pick a day to try it again.",
        width: 1604,
        height: 1038,
      },
      {
        id: "recipes",
        label: "Recipes",
        src: "/images/kibako/recipes.webp",
        alt: "Recipe cards in Kibako with photos, times, calories and ratings",
        caption: "Your Markdown recipes, shown as cards you can sort, group and filter.",
        width: 1604,
        height: 1038,
      },
    ],
  },
  {
    id: "macpulse",
    name: "MacPulse",
    summary:
      "A native menu bar app that shows how your Mac is doing and helps you take care of its battery.",
    detail:
      "It only takes readings while you have it open, so it uses almost no CPU the rest of the time. On Apple Silicon, you can set a charge limit, and if the app ever crashes, a watchdog turns charging back on.",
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
        caption: "Storage, memory, battery, Wi‑Fi and more.",
        width: 800,
        height: 1040,
      },
      {
        id: "battery",
        label: "Charge limiter",
        src: "/images/macpulse/battery.webp",
        alt: "MacPulse battery detail with the charge limiter",
        caption: "See battery health and limit charging with a slider.",
        width: 800,
        height: 1040,
      },
      {
        id: "cpu",
        label: "CPU",
        src: "/images/macpulse/cpu.webp",
        alt: "MacPulse CPU detail with the busiest apps",
        caption: "See how hot your Mac is and quit busy apps.",
        width: 800,
        height: 966,
      },
    ],
  },
  {
    id: "stress",
    name: "StressAlpha",
    summary:
      "Ask “what if?” about 521 stocks. Change the assumptions behind their earnings and watch the valuation move.",
    detail:
      "Move demand, margins or costs and the results update right away, because the data is already in your browser. AI reads the company filings, but it never does the math. That’s one TypeScript engine, shared by the server and the browser. Reports are stored in Postgres, as a mix of regular tables and JSONB.",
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
        caption: "See what a company could be worth if things go well, as expected, or badly.",
        width: 1600,
        height: 963,
      },
      {
        id: "screener",
        label: "Screener",
        src: "/images/stress-alpha/screener-preview.webp",
        alt: "StressAlpha stock screener",
        caption: "Filter all 521 stocks and compare them side by side.",
        width: 1600,
        height: 963,
      },
      {
        id: "memo",
        label: "Investment memo",
        src: "/images/stress-alpha/memo-preview.webp",
        alt: "StressAlpha investment committee memo",
        caption: "A memo you can print, with a 30-point check of the company’s fundamentals.",
        width: 1600,
        height: 963,
      },
    ],
  },
  {
    id: "poke",
    name: "PokéBastion TD",
    summary:
      "A roguelike tower defense game in your browser. There’s no set path, so your walls decide where enemies go.",
    detail:
      "Put a wall in front of the enemies and they’ll walk around it, or smash through if the detour is too long. You can play as 68 Pokémon from 30 evolution lines, and move them in the middle of a wave. The game also runs without graphics, so I have bots play it to check that every difficulty stays fair.",
    builtWith: "TypeScript, Phaser 3, Vite, HTML5 Canvas, Vitest and Playwright",
    links: [
      { label: "Play in the browser", href: "https://kding60.github.io/pokebastion/" },
      { label: "Source", href: "https://github.com/kding60/pokebastion" },
    ],
    layout: "full",
    maze: { label: "Try a maze" },
    stage: "bg-[#16301f]",
    glow: "rgba(70, 150, 88, 0.13)",
    shots: [
      {
        id: "combat",
        label: "Wave combat",
        src: "/images/pokebastion/combat.webp",
        alt: "PokéBastion TD wave combat on the open grid",
        caption: "Enemies find their way around your walls and towers.",
        width: 1600,
        height: 900,
      },
      {
        id: "prep",
        label: "Maze building",
        src: "/images/pokebastion/prep.webp",
        alt: "PokéBastion TD prep phase with a path preview",
        caption: "Place a wall and see where the next wave will walk.",
        width: 1600,
        height: 900,
      },
      {
        id: "draft",
        label: "Draft",
        src: "/images/pokebastion/draft.webp",
        alt: "PokéBastion TD unit draft",
        caption: "Pick your starters, then build your team as they evolve.",
        width: 1600,
        height: 900,
      },
    ],
  },
];
