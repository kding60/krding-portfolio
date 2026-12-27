/**
 * The ground rules of PokéBastion TD (src/engine/pathfinding.ts there), on a small
 * clearing: enemies walk in eight directions, never cut a corner, and go around a
 * barricade unless the way around is more than twelve tiles longer. Then they break it.
 */
export interface Tile {
  x: number;
  y: number;
}

/** t is a tree and w is water, which nobody crosses. c is the Pokémon Center, s the gate. */
export const CLEARING = [
  "tt...........t",
  "t..ww..ww.....",
  "...ww..ww.....",
  "s..........cc.",
  "...........cc.",
  "...ww..ww.....",
  "t..ww..ww.....",
  "tt...........t",
];
export const COLS = CLEARING[0].length;
export const ROWS = CLEARING.length;
export const WALLS = 8;
/** The longest walk that a search over many thousands of mazes found, in tiles. */
export const LONGEST = 27.65;

/** A fresh barricade has 120 HP, and the game adds 10 + HP / 60 tiles for it. */
const BREAK_COST = 10 + 120 / 60;

const index = (x: number, y: number) => y * COLS + x;
const tileAt = (x: number, y: number) => CLEARING[y]?.[x];
const open = (x: number, y: number) => {
  const tile = tileAt(x, y);
  return tile !== undefined && tile !== "t" && tile !== "w";
};
const find = (kind: string) =>
  CLEARING.flatMap((row, y) =>
    [...row].flatMap((tile, x) => (tile === kind ? [{ x, y }] : []))
  );
export const GATE = find("s")[0];
const CENTER = find("c");
export const canBuild = (x: number, y: number) => tileAt(x, y) === ".";

const STEPS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];

/** Steps left on open ground, which never overestimates the way. */
const stepsLeft = (x: number, y: number) =>
  Math.min(
    ...CENTER.map((c) => {
      const dx = Math.abs(x - c.x);
      const dy = Math.abs(y - c.y);
      return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
    })
  );
// Of two equally long ways, the game takes the one closer to the straight line
const aim = CENTER.reduce((a, b) =>
  Math.abs(GATE.x - b.x) + Math.abs(GATE.y - b.y) <
  Math.abs(GATE.x - a.x) + Math.abs(GATE.y - a.y)
    ? b
    : a
);
const sideways = (x: number, y: number) =>
  Math.abs((x - aim.x) * (GATE.y - aim.y) - (GATE.x - aim.x) * (y - aim.y)) * 0.0001;

export interface Walk {
  path: Tile[];
  /** In tiles; a diagonal step counts 1.4. */
  length: number;
  /** The barricade it breaks, where the path ends. */
  broken: Tile | null;
}

export function walk(walls: ReadonlySet<number>): Walk {
  const size = COLS * ROWS;
  const cost = new Float64Array(size).fill(Infinity);
  const guess = new Float64Array(size).fill(Infinity);
  const from = new Int32Array(size).fill(-1);
  const done = new Uint8Array(size);
  const start = index(GATE.x, GATE.y);
  cost[start] = 0;
  guess[start] = stepsLeft(GATE.x, GATE.y);
  // The game's own queue, step for step, so that both take the same way
  const queue = [start];
  const swap = (i: number, j: number) => {
    [queue[i], queue[j]] = [queue[j], queue[i]];
  };
  const push = (tile: number) => {
    let i = queue.push(tile) - 1;
    while (i > 0) {
      const above = (i - 1) >> 1;
      if (guess[queue[i]] >= guess[queue[above]]) break;
      swap(i, above);
      i = above;
    }
  };
  const pop = () => {
    const first = queue[0];
    const last = queue.pop()!;
    if (!queue.length) return first;
    queue[0] = last;
    for (let i = 0; ; ) {
      const left = 2 * i + 1;
      if (left >= queue.length) return first;
      const right = left + 1;
      const next =
        right < queue.length && guess[queue[right]] < guess[queue[left]] ? right : left;
      if (guess[queue[next]] >= guess[queue[i]]) return first;
      swap(i, next);
      i = next;
    }
  };
  while (queue.length) {
    const at = pop();
    if (done[at]) continue;
    done[at] = 1;
    const x = at % COLS;
    const y = Math.floor(at / COLS);
    if (tileAt(x, y) === "c") {
      const path: Tile[] = [];
      for (let i = at; i >= 0; i = from[i])
        path.unshift({ x: i % COLS, y: Math.floor(i / COLS) });
      const hit = path.findIndex((p) => walls.has(index(p.x, p.y)));
      const walked = hit < 0 ? path : path.slice(0, hit + 1);
      const length = walked
        .slice(1)
        .reduce((sum, p, i) => sum + Math.hypot(p.x - walked[i].x, p.y - walked[i].y), 0);
      return { path: walked, length, broken: hit < 0 ? null : path[hit] };
    }
    for (const [dx, dy] of STEPS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!open(nx, ny)) continue;
      const free = (cx: number, cy: number) => open(cx, cy) && !walls.has(index(cx, cy));
      if (dx && dy && (!free(nx, y) || !free(x, ny))) continue;
      const next = index(nx, ny);
      const way = cost[at] + Math.hypot(dx, dy) + (walls.has(next) ? BREAK_COST : 0);
      if (done[next] || way >= cost[next]) continue;
      cost[next] = way;
      guess[next] = way + stepsLeft(nx, ny) + sideways(nx, ny);
      from[next] = at;
      push(next);
    }
  }
  return { path: [GATE], length: 0, broken: null };
}

export const wallAt = index;
