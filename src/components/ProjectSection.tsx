import dynamic from "next/dynamic";
import React, { useEffect, useRef, useState } from "react";
import { smallerShots, type Project, type Shot } from "@/lib/projects";
import { fetchWhenNear } from "@/lib/warm";

// Only fetched when a visitor opens it
const MazeStage = dynamic(
  () => import("./MazeStage").then((module) => module.MazeStage),
  { ssr: false }
);

interface ProjectSectionProps {
  project: Project;
  activeIdx: number;
  onSelect: (idx: number) => void;
  onExpand: (idx: number) => void;
}

function ShotTabs({ project, activeIdx, onSelect }: ProjectSectionProps) {
  const { id, name, shots, maze } = project;
  const tabs = maze ? [...shots, { id: "maze", label: maze.label }] : shots;
  return (
    <div
      role="tablist"
      aria-label={maze ? `${name} screenshots and maze` : `${name} screenshots`}
      className="flex flex-wrap items-center sm:shrink-0 gap-x-5 sm:gap-x-8 gap-y-2 text-[15px]"
    >
      {tabs.map((shot, idx) => {
        const active = idx === activeIdx;
        // The maze is there to be played, so it looks like a button until it is open
        const play = shot.id === "maze";
        return (
          <button
            key={shot.id}
            id={`${id}-tab-${shot.id}`}
            type="button"
            role="tab"
            tabIndex={active ? 0 : -1}
            aria-selected={active}
            aria-controls={`${id}-panel`}
            onClick={() => onSelect(idx)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              e.preventDefault();
              const step = e.key === "ArrowRight" ? 1 : -1;
              const next = (idx + step + tabs.length) % tabs.length;
              onSelect(next);
              document.getElementById(`${id}-tab-${tabs[next].id}`)?.focus();
            }}
            className={`py-2 whitespace-nowrap transition-colors ${
              play
                ? `flex items-center gap-2.5 px-5 rounded-full border-2 border-lantern font-medium ${
                    active ? "text-ink" : "bg-lantern text-ground hover:bg-ink hover:border-ink"
                  }`
                : `border-b-2 ${
                    active
                      ? "border-lantern text-ink"
                      : "border-transparent text-inkMuted hover:text-ink"
                  }`
            }`}
          >
            {play && (
              <svg viewBox="0 0 12 14" aria-hidden="true" className="h-3 fill-current">
                <path d="M0 0L12 7L0 14Z" />
              </svg>
            )}
            {shot.label}
          </button>
        );
      })}
    </div>
  );
}

function PopoverStage({ project, onExpand }: ProjectSectionProps) {
  return (
    <div
      style={{ "--glow": project.glow } as React.CSSProperties}
      className={`rounded-stage stage-glow ${project.stage} flex md:grid md:grid-cols-3 items-start gap-5 lg:gap-8 overflow-x-auto snap-x snap-mandatory px-6 py-10 sm:px-10 lg:px-14 lg:py-16`}
    >
      {project.shots.map((shot, idx) => (
        <figure
          key={shot.id}
          className="snap-center shrink-0 w-[82%] sm:w-[56%] md:w-auto"
        >
          <button
            type="button"
            onClick={() => onExpand(idx)}
            aria-label={`Enlarge: ${shot.label}`}
            className="block w-full cursor-zoom-in rounded-[22px] md:aspect-[800/1040]"
          >
            <img
              src={shot.src}
              alt={shot.alt}
              width={shot.width}
              height={shot.height}
              loading="lazy"
              className="w-full h-auto drop-shadow-[0_24px_36px_rgba(8,4,28,0.55)]"
            />
          </button>
          <figcaption className="mt-6 text-[15px] leading-relaxed text-[#c4c1d0]">
            {shot.caption}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

/**
 * How wide a screenshot is drawn on its stage. A window is held by the stage's height
 * (5:4, from 640px 16:10, less 4% on every side). The browser takes this as the picture's
 * own width, so it must not be too small: it is rounded up.
 */
function drawnWidth({ width, height }: Shot, full: boolean) {
  const share = (tall: number) =>
    full ? 1 : Math.ceil(Math.min(0.92, tall * (width / height)) * 100 + 1) / 100;
  const phone = share(0.72);
  const wide = share(0.545);
  return `(min-width: 1360px) ${Math.ceil(1280 * wide)}px, (min-width: 640px) calc((100vw - 80px) * ${wide}), calc((100vw - 40px) * ${phone})`;
}

function ShotStage(props: ProjectSectionProps) {
  const { project, activeIdx, onSelect, onExpand } = props;
  // Past the last screenshot comes the maze
  const shot: Shot | undefined = project.shots[activeIdx];
  const [note, setNote] = useState<React.ReactNode>(null);
  const full = project.layout === "full";
  const panelRef = useRef<HTMLDivElement>(null);

  // So that the other tabs open at once. The first picture is on the page already
  useEffect(() => {
    if (!panelRef.current) return;
    return fetchWhenNear(
      panelRef.current,
      project.shots.slice(1).map((other) => ({
        src: other.src,
        srcSet: smallerShots(other),
        sizes: drawnWidth(other, full),
      }))
    );
  }, [project, full]);

  return (
    <>
      <div
        ref={panelRef}
        id={`${project.id}-panel`}
        role="tabpanel"
        aria-labelledby={`${project.id}-tab-${shot?.id ?? "maze"}`}
        style={{ "--glow": project.glow } as React.CSSProperties}
        className={`relative rounded-stage stage-glow overflow-hidden ${project.stage} ${
          full ? "aspect-[16/9]" : "aspect-[5/4] sm:aspect-[16/10]"
        }`}
      >
        {shot ? (
          <button
            type="button"
            onClick={() => onExpand(activeIdx)}
            aria-label={`Enlarge: ${shot.label}`}
            className={`w-full h-full flex items-center justify-center cursor-zoom-in ${
              full ? "" : "p-[4%]"
            }`}
          >
            <img
              key={shot.id}
              sizes={drawnWidth(shot, full)}
              srcSet={smallerShots(shot)}
              src={shot.src}
              alt={shot.alt}
              width={shot.width}
              height={shot.height}
              loading="lazy"
              className={
                full
                  ? "shot-enter w-full h-full object-cover"
                  : "shot-enter w-auto h-auto max-w-full max-h-full rounded-[10px] shadow-[0_24px_60px_-12px_rgba(0,0,0,0.6)]"
              }
            />
          </button>
        ) : (
          <MazeStage onNote={setNote} />
        )}
      </div>
      <div className="mt-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-x-10 gap-y-3">
        <ShotTabs {...props} />
        <p className="text-[15px] text-inkMuted sm:text-right">{shot ? shot.caption : note}</p>
      </div>
    </>
  );
}

export function ProjectSection(props: ProjectSectionProps) {
  const { project } = props;
  return (
    <article id={project.id} className="moonlit scroll-mt-24 pt-24 sm:pt-36">
      <div className="mb-10 sm:mb-14 grid lg:grid-cols-12 gap-x-10 gap-y-5 items-end">
        <h2 className="lg:col-span-6 font-display text-[2.75rem] sm:text-6xl leading-none text-ink">
          {project.name}
        </h2>
        <p className="lg:col-start-7 lg:col-span-6 text-lg sm:text-[1.375rem] leading-snug text-ink">
          {project.summary}
        </p>
      </div>

      {project.layout === "popovers" ? (
        <PopoverStage {...props} />
      ) : (
        <ShotStage {...props} />
      )}

      <div className="mt-8 sm:mt-10 grid lg:grid-cols-12 gap-x-10 gap-y-6">
        <div className="lg:col-span-5 flex flex-wrap items-center gap-x-6 gap-y-3 self-start">
          {project.links.map((link, idx) => (
            <a
              key={link.href}
              href={link.href}
              target="_blank"
              rel="noreferrer"
              className={
                idx === 0
                  ? "px-5 py-2.5 rounded-full bg-ink text-ground font-medium hover:bg-lantern transition-colors"
                  : "py-2.5 text-ink underline decoration-inkMuted/50 underline-offset-[6px] hover:decoration-lantern transition-colors"
              }
            >
              {link.label}
            </a>
          ))}
        </div>
        <div className="lg:col-start-7 lg:col-span-6 leading-relaxed text-inkMuted">
          <p>{project.detail}</p>
          <p className="mt-3">
            <span className="text-ink">Built with</span> {project.builtWith}.
          </p>
        </div>
      </div>
    </article>
  );
}
