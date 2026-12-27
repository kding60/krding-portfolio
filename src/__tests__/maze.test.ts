import { describe, expect, it } from "vitest";
import { canBuild, LONGEST, walk, wallAt } from "../lib/maze";

const walls = (...tiles: [number, number][]) => new Set(tiles.map(([x, y]) => wallAt(x, y)));
const BRIDGES: [number, number][] = [[3, 3], [3, 4], [7, 3], [7, 4]];

describe("maze", () => {
  it("goes straight to the Pokémon Center when nothing is in the way", () => {
    expect(walk(new Set())).toMatchObject({ length: 11, broken: null });
  });
  it("goes around walls without cutting their corners", () => {
    const { length, broken, path } = walk(walls(...BRIDGES, [3, 0], [7, 7]));
    expect(broken).toBeNull();
    expect(length).toBeCloseTo(22.071, 3);
    path.slice(1).forEach(({ x, y }, i) => {
      const from = path[i];
      if (x !== from.x && y !== from.y)
        [wallAt(x, from.y), wallAt(from.x, y)].forEach((side) =>
          expect(walls(...BRIDGES, [3, 0], [7, 7]).has(side)).toBe(false)
        );
    });
  });
  it("breaks through when no way is left", () => {
    expect(walk(walls(...BRIDGES, [3, 0], [3, 7])).broken).not.toBeNull();
  });
  it("can reach the longest walk with eight walls", () => {
    const best = walls([6, 0], [9, 1], [1, 3], [2, 3], [6, 3], [0, 4], [5, 4], [6, 4]);
    expect(walk(best).length).toBeGreaterThanOrEqual(LONGEST);
  });
  it("keeps water, trees, the gate and the Pokémon Center free", () => {
    expect([canBuild(3, 1), canBuild(0, 0), canBuild(0, 3), canBuild(11, 3), canBuild(-1, 0)]).toEqual(
      Array(5).fill(false)
    );
  });
});
