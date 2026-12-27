"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  canBuild,
  COLS,
  GATE,
  LONGEST,
  ROWS,
  walk,
  wallAt,
  WALLS,
  type Tile,
  type Walk,
} from "@/lib/maze";

/** The game's own scale: a tile is 32 units, and Rattata walks 1.85 tiles a second. */
const TILE = 32;
const SPEED = 1.85;
/**
 * Its walking sheet: 7 pictures across, one row for each direction. Each leap was drawn
 * a quarter of a tile forward and back again, which jerks at a steady pace, so here
 * the pictures are moved to stand on one spot: 24, 24, where the original has its shadow.
 */
const SHEET = { width: 48, height: 40, frames: 7 };
/** Two leaps a second. The first picture stays half as long again as the others. */
const frameAt = (seconds: number) => {
  const tick = (seconds * 60) % 30;
  return tick < 6 ? 0 : 1 + Math.floor((tick - 6) / 4);
};
const PAUSE = 1.2;

const SPOTS = Array.from({ length: COLS * ROWS }, (_, i) => ({
  x: i % COLS,
  y: Math.floor(i / COLS),
})).filter(({ x, y }) => canBuild(x, y));

const middle = ({ x, y }: Tile) => [(x + 0.5) * TILE, (y + 0.5) * TILE];

/** Which of the 16 pictures joins a wall to its neighbours: north 1, east 2, south 4, west 8. */
const joins = (walls: ReadonlySet<number>, { x, y }: Tile) =>
  [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ].reduce(
    (sum, [dx, dy], bit) =>
      sum + (canBuild(x + dx, y + dy) && walls.has(wallAt(x + dx, y + dy)) ? 1 << bit : 0),
    0
  );

function Route({ path, broken }: Walk) {
  // It ends at the wall it breaks, or at the walls of the Pokémon Center
  const line = path.slice(0, -1).map((tile) => middle(tile).join(",")).join(" ");
  const colour = broken ? "#f97316" : "#fff";
  const arrows = path.slice(0, -2).flatMap((from, i) => {
    if (i % 3) return [];
    const [ax, ay] = middle(from);
    const [bx, by] = middle(path[i + 1]);
    const turn = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
    return [`translate(${(ax + bx) / 2} ${(ay + by) / 2}) rotate(${turn})`];
  });
  return (
    <svg
      viewBox={`0 0 ${COLS * TILE} ${ROWS * TILE}`}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
      fill="none"
    >
      <polyline points={line} stroke="#0f172a" strokeOpacity="0.75" strokeWidth="5" className="march" />
      <polyline points={line} stroke={colour} strokeWidth="2.5" className="march" />
      {arrows.map((transform) => (
        <g key={transform} transform={transform}>
          <path d="M-4 -4L3 0L-4 4" stroke="#0f172a" strokeWidth="4" />
          <path d="M-4 -4L3 0L-4 4" stroke={colour} strokeWidth="2" />
        </g>
      ))}
    </svg>
  );
}

/** Walks the route again and again while it can be seen. */
function Rattata({ path, broken }: Walk) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sprite = ref.current;
    if (!sprite) return;
    // It stops in front of the wall it breaks
    const way = broken ? path.slice(0, -1) : path;
    const place = (step: number, share: number, frame: number) => {
      const from = way[step];
      const to = path[step + 1] ?? from;
      const x = from.x + (to.x - from.x) * share + 0.5;
      const y = from.y + (to.y - from.y) * share + 0.5;
      const turn = Math.round(Math.atan2(to.y - from.y, to.x - from.x) / (Math.PI / 4));
      const row = (((2 - turn) % 8) + 8) % 8;
      sprite.style.transform = `translate(calc(${x} * var(--tile) - 50%), calc(${y} * var(--tile) - 60%))`;
      sprite.style.backgroundPosition = `${(frame / (SHEET.frames - 1)) * 100}% ${(row / 7) * 100}%`;
    };
    place(0, 0, 0);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lengths = way
      .slice(1)
      .map((tile, i) => Math.hypot(tile.x - way[i].x, tile.y - way[i].y));
    const whole = lengths.reduce((a, b) => a + b, 0);
    let rafId = 0;
    let begun = 0;
    const move = (now: number) => {
      begun ||= now;
      const seconds = (now - begun) / 1000;
      let left = seconds * SPEED;
      if (left > whole + PAUSE * SPEED) {
        begun = now;
        left = 0;
      }
      let step = 0;
      while (step < lengths.length && left >= lengths[step]) left -= lengths[step++];
      const arrived = step === lengths.length;
      // Inside the Pokémon Center it is out of sight
      const inside = !broken && (arrived || (step === lengths.length - 1 && left > 0.35));
      sprite.style.opacity = inside ? "0" : "1";
      place(
        step,
        arrived ? 0 : left / lengths[step],
        arrived ? 0 : frameAt(seconds)
      );
      rafId = requestAnimationFrame(move);
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(rafId);
      begun = 0;
      if (entry.isIntersecting) rafId = requestAnimationFrame(move);
    });
    observer.observe(sprite.parentElement!);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(rafId);
    };
  }, [path, broken]);
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="absolute left-0 top-0 pointer-events-none transition-opacity duration-150 [image-rendering:pixelated]"
      style={{
        width: `calc(${SHEET.width / TILE} * var(--tile))`,
        height: `calc(${SHEET.height / TILE} * var(--tile))`,
        backgroundImage: "url(/images/maze/rattata.webp)",
        backgroundSize: `${SHEET.frames * 100}% 800%`,
      }}
    />
  );
}

function Credit({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="underline decoration-inkMuted/50 underline-offset-4 hover:text-ink transition-colors"
    >
      {children}
    </a>
  );
}

export function MazeStage({ onNote }: { onNote: (note: React.ReactNode) => void }) {
  const [walls, setWalls] = useState<ReadonlySet<number>>(new Set());
  const [focused, setFocused] = useState(0);
  const boardRef = useRef<HTMLDivElement>(null);
  const route = useMemo(() => walk(walls), [walls]);
  const left = WALLS - walls.size;

  const toggle = (tile: Tile) => {
    const spot = wallAt(tile.x, tile.y);
    const next = new Set(walls);
    if (!next.delete(spot)) {
      if (!left) return;
      next.add(spot);
    }
    setWalls(next);
  };

  useEffect(() => {
    const tiles = Math.round(route.length);
    const text = !walls.size
      ? `Rattata walks ${tiles} tiles to the Pokémon Center. Can ${WALLS} walls slow it down?`
      : route.broken
        ? "That’s too long a walk, so Rattata is breaking through. Try leaving a gap."
        : route.length >= LONGEST
          ? `${tiles} tiles! That’s the longest route I’ve found.`
          : `Rattata walks ${tiles} tiles. The longest route I’ve found is ${Math.round(LONGEST)}. ${
              left ? `${left} ${left === 1 ? "wall" : "walls"} left.` : "Remove a wall to try another spot."
            }`;
    onNote(
      <>
        <span role="status">{text}</span>{" "}
        {walls.size > 0 && (
          <button
            type="button"
            onClick={() => setWalls(new Set())}
            className="text-ink underline decoration-inkMuted/50 underline-offset-[6px] hover:decoration-lantern transition-colors"
          >
            Clear
          </button>
        )}
        <span className="block mt-1 text-sm">
          Rattata by Chunsoft, from{" "}
          <Credit href="https://sprites.pmdcollab.org">PMD Sprite Collab</Credit>
        </span>
      </>
    );
  }, [walls, route, left, onNote]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    const step = {
      ArrowRight: [1, 0],
      ArrowLeft: [-1, 0],
      ArrowDown: [0, 1],
      ArrowUp: [0, -1],
    }[event.key];
    if (!step) return;
    event.preventDefault();
    let { x, y } = SPOTS[focused];
    // Over trees and water to the next free tile
    do {
      x += step[0];
      y += step[1];
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
    } while (!canBuild(x, y));
    const next = SPOTS.findIndex((spot) => spot.x === x && spot.y === y);
    setFocused(next);
    boardRef.current?.querySelectorAll("button")[next]?.focus();
  };

  return (
    <div className="relative w-full h-full [container-type:size] bg-[url(/images/maze/clearing-688.webp)] sm:bg-[url(/images/maze/clearing.webp)] bg-cover bg-center">
      <div
        ref={boardRef}
        role="group"
        aria-label={`Clearing with ${COLS} columns and ${ROWS} rows. Rattata comes in at the left in row ${GATE.y + 1}.`}
        onKeyDown={onKeyDown}
        className="absolute inset-y-0 left-1/2 -translate-x-1/2"
        style={
          {
            "--tile": `${100 / ROWS}cqh`,
            width: `calc(${COLS} * var(--tile))`,
          } as React.CSSProperties
        }
      >
        <Route {...route} />
        {[...walls]
          .sort((a, b) => a - b)
          .map((spot) => {
            const tile = { x: spot % COLS, y: Math.floor(spot / COLS) };
            const picture = joins(walls, tile);
            return (
              <div
                key={spot}
                aria-hidden="true"
                className="absolute pointer-events-none bg-[url(/images/maze/walls.webp)] [background-size:400%_400%]"
                style={{
                  // A wall is drawn half a tile larger than its place, to meet the next one
                  left: `calc(${tile.x - 0.25} * var(--tile))`,
                  top: `calc(${tile.y - 0.25} * var(--tile))`,
                  width: "calc(1.5 * var(--tile))",
                  height: "calc(1.5 * var(--tile))",
                  backgroundPosition: `${((picture % 4) / 3) * 100}% ${(Math.floor(picture / 4) / 3) * 100}%`,
                }}
              />
            );
          })}
        {route.broken && (
          <div
            aria-hidden="true"
            className="absolute pointer-events-none border-2 border-[#ef4444] rounded-[3px]"
            style={{
              left: `calc(${route.broken.x} * var(--tile))`,
              top: `calc(${route.broken.y} * var(--tile))`,
              width: "var(--tile)",
              height: "var(--tile)",
            }}
          />
        )}
        <Rattata {...route} />
        {SPOTS.map((tile, i) => {
          const built = walls.has(wallAt(tile.x, tile.y));
          return (
            <button
              key={`${tile.x}-${tile.y}`}
              type="button"
              tabIndex={i === focused ? 0 : -1}
              aria-pressed={built}
              aria-label={`Wall in column ${tile.x + 1}, row ${tile.y + 1}`}
              onFocus={() => setFocused(i)}
              onClick={() => toggle(tile)}
              className={`absolute rounded-[4px] focus-visible:-outline-offset-2 ${
                left || built ? "hover:bg-white/25" : "cursor-default"
              }`}
              style={{
                left: `calc(${tile.x} * var(--tile))`,
                top: `calc(${tile.y} * var(--tile))`,
                width: "var(--tile)",
                height: "var(--tile)",
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
