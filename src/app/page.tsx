"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Lightbox } from "@/components/Lightbox";
import { NightLake } from "@/components/NightLake";
import { ProjectSection } from "@/components/ProjectSection";
import { glide } from "@/lib/glide";
import { PROJECTS } from "@/lib/projects";

const HERO_LAKE = 0.36;
const CLOSING_LAKE = 0.42;

const EXPERIENCE = [
  {
    company: "Amazon Prime Video",
    role: "Software Engineer, Seattle",
    years: "2025 to now",
    points: [
      "Launched Prime Video's new-title email notification service, and moved push targeting to online machine learning inference with Apache Spark and AWS Step Functions.",
      "Replaced static campaign configuration with a cached DynamoDB store and automated payload validation, which sped up rollouts.",
      "Built AI agent workflows for on-call triage, log investigation and CloudWatch alarm tuning, and an internal A/B experiment reporting tool.",
    ],
  },
  {
    company: "Peraton",
    role: "Software Engineer II, Santa Clara",
    years: "2023 to 2025",
    points: [
      "Built interactive Angular dashboards and form workflows, with C# and .NET microservices and tuned SQL behind them.",
      "Standardized REST API contracts across teams, introduced SonarQube checks, and mentored incoming engineers.",
    ],
  },
];

const STACK = [
  ["Languages", "Python, TypeScript, Java, C#, SQL, Scala, C++, Swift"],
  ["Frontend", "React, Next.js, Angular, TanStack Query, Tailwind CSS, Phaser 3, SwiftUI"],
  ["Backend and data", ".NET, Node.js, PostgreSQL, DynamoDB, Apache Spark, Drizzle ORM, Supabase"],
  ["Machine learning", "PyTorch, TensorFlow, scikit-learn, Pandas, NumPy"],
  ["Cloud and testing", "AWS, Docker, Linux, Vitest, Playwright, SonarQube"],
];

const inlineLink =
  "underline decoration-inkMuted/50 underline-offset-[6px] hover:decoration-lantern transition-colors";

export default function PortfolioPage() {
  const [shotIdx, setShotIdx] = useState<Record<string, number>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pastHero, setPastHero] = useState(false);

  // Comes from the closing lake once it is drawn; without it there is no button
  const [releaseLantern, setReleaseLantern] = useState<(() => void) | null>(null);
  const onLakeReady = useCallback(
    (release: (() => void) | null) => setReleaseLantern(() => release),
    []
  );

  const nameRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const name = nameRef.current;
    if (!name) return;
    const observer = new IntersectionObserver(
      ([entry]) => setPastHero(!entry.isIntersecting),
      { rootMargin: "-56px 0px 0px 0px" }
    );
    observer.observe(name);
    return () => observer.disconnect();
  }, []);

  const selectShot = (id: string, idx: number) =>
    setShotIdx((prev) => ({ ...prev, [id]: idx }));

  const expanded = PROJECTS.find((p) => p.id === expandedId);

  return (
    <div className="min-h-screen">
      <a
        href="#projects"
        onClick={glide}
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-4 focus:z-[60] focus:px-4 focus:py-2 focus:rounded-full focus:bg-lantern focus:text-ground focus:font-semibold"
      >
        Skip to projects
      </a>

      <header
        className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${
          pastHero ? "bg-ground" : ""
        } after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-6 after:bg-gradient-to-b after:from-ground after:to-transparent after:transition-opacity after:duration-300 ${
          pastHero ? "after:opacity-100" : "after:opacity-0"
        }`}
      >
        <div className="page-width h-14 sm:h-16 flex items-center justify-between gap-4">
          <a
            href="#top"
            onClick={glide}
            tabIndex={pastHero ? 0 : -1}
            aria-hidden={!pastHero}
            className={`font-signature text-[2rem] leading-none text-ink transition-opacity duration-300 ${
              pastHero ? "opacity-100" : "opacity-0 pointer-events-none"
            }`}
          >
            Kevin Ding
          </a>
          <nav
            aria-label="Main"
            className="flex items-center gap-5 sm:gap-8 text-[15px] text-ink"
          >
            <a
              href="#projects"
              onClick={glide}
              className="hover:text-lantern transition-colors"
            >
              Projects
            </a>
            <a
              href="#experience"
              onClick={glide}
              className="hover:text-lantern transition-colors"
            >
              Experience
            </a>
            <a
              href="https://github.com/kding60"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline hover:text-lantern transition-colors"
            >
              GitHub
            </a>
            <a
              href="https://www.linkedin.com/in/krding"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline hover:text-lantern transition-colors"
            >
              LinkedIn
            </a>
          </nav>
        </div>
      </header>

      <main className="night-air">
        {/* The name stands on the shore; the lake holds its reflection */}
        <section
          id="top"
          className="relative h-[100svh] min-h-[560px] max-h-[1200px] overflow-hidden night-sky touchable"
        >
          {/* The empty lake, until the living one is drawn over it. An upright window draws
              the valley as wide as itself, so there the picture may be stretched */}
          <picture>
            <source media="(max-aspect-ratio: 11/10)" srcSet="/images/lake-tall.webp" />
            <img
              src="/images/lake-wide.webp"
              alt=""
              fetchPriority="high"
              className="absolute inset-0 w-full h-full pointer-events-none object-cover [@media(max-aspect-ratio:11/10)]:object-fill"
            />
          </picture>
          <NightLake
            shore={HERO_LAKE}
            headlineRef={nameRef}
            paused={Boolean(expanded)}
          />
          <div
            className="absolute inset-x-0 flex justify-center"
            style={{ bottom: `${HERO_LAKE * 100}%` }}
          >
            <h1
              ref={nameRef}
              className="hero-name font-signature font-normal text-ink whitespace-nowrap text-[clamp(5rem,min(25vw,29svh),17rem)] leading-[0.8]"
            >
              Kevin Ding
            </h1>
          </div>
          <div className="absolute inset-x-0 bottom-0 pb-8 sm:pb-12 px-6 text-center">
            <p className="hero-intro text-lg sm:text-[1.375rem] leading-[1.45] text-ink">
              <span className="block text-balance">
                I build software at Amazon Prime Video.
              </span>
              <span className="block mt-2 sm:mt-1 text-balance">
                Off the clock, I exercise, cook, and make apps and games.
              </span>
            </p>
            {/* A phone's header has no room for these */}
            <p className="hero-intro sm:hidden mt-4 flex justify-center gap-8 text-ink">
              <a
                href="https://github.com/kding60"
                target="_blank"
                rel="noreferrer"
                className={inlineLink}
              >
                GitHub
              </a>
              <a
                href="https://www.linkedin.com/in/krding"
                target="_blank"
                rel="noreferrer"
                className={inlineLink}
              >
                LinkedIn
              </a>
            </p>
          </div>
        </section>

        <section
          id="projects"
          aria-label="Projects"
          className="page-width scroll-mt-0"
        >
          {PROJECTS.map((project) => (
            <ProjectSection
              key={project.id}
              project={project}
              activeIdx={shotIdx[project.id] ?? 0}
              onSelect={(idx) => selectShot(project.id, idx)}
              onExpand={(idx) => {
                selectShot(project.id, idx);
                setExpandedId(project.id);
              }}
            />
          ))}
        </section>

        <section
          id="experience"
          className="moonlit page-width scroll-mt-8 pt-32 sm:pt-48 pb-24 sm:pb-32"
        >
          <h2 className="font-display text-[2.75rem] sm:text-6xl leading-none text-ink">
            Experience
          </h2>
          <div className="mt-12 sm:mt-16 space-y-14 sm:space-y-20">
            {EXPERIENCE.map((job) => (
              <div
                key={job.company}
                className="grid lg:grid-cols-12 gap-x-10 gap-y-5"
              >
                <div className="lg:col-span-5">
                  <h3 className="font-display text-[1.75rem] leading-tight text-ink">
                    {job.company}
                  </h3>
                  <p className="mt-2 text-inkMuted">{job.role}</p>
                  <p className="text-inkMuted">{job.years}</p>
                </div>
                <ul className="lg:col-start-7 lg:col-span-6 space-y-4 text-lg leading-relaxed text-ink/90">
                  {job.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-24 sm:mt-32 grid lg:grid-cols-12 gap-x-10 gap-y-16">
            <div className="lg:col-span-5 space-y-14">
              <div>
                <h3 className="font-display text-[1.75rem] text-ink">Education</h3>
                <p className="mt-5 text-ink">Georgia Institute of Technology</p>
                <p className="text-inkMuted">
                  M.S. in Computer Science, Machine Learning
                </p>
                <p className="mt-4 text-ink">
                  University of California, Santa Cruz
                </p>
                <p className="text-inkMuted">
                  B.S. in Computer Science, summa cum laude
                </p>
              </div>
              <div>
                <h3 className="font-display text-[1.75rem] text-ink">Awards</h3>
                <p className="mt-5 text-ink">
                  First place, 2024 Cisco HackAIthon @Catalyst
                </p>
                <p className="text-inkMuted max-w-[44ch]">
                  For the Webex AI Speech Assistant, which gives live feedback
                  on clarity, pacing and tone in meetings.
                </p>
              </div>
            </div>
            <div className="lg:col-start-7 lg:col-span-6">
              <h3 className="font-display text-[1.75rem] text-ink">
                What I work with
              </h3>
              <dl className="mt-5 space-y-4">
                {STACK.map(([area, tools]) => (
                  <div key={area} className="sm:grid sm:grid-cols-[10rem_1fr] gap-6">
                    <dt className="text-ink">{area}</dt>
                    <dd className="text-inkMuted leading-relaxed">{tools}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>
      </main>

      {/* The page ends back at the lake */}
      <footer className="relative h-[70svh] min-h-[460px] max-h-[820px] overflow-hidden night-sky touchable">
        <NightLake
          shore={CLOSING_LAKE}
          paused={Boolean(expanded)}
          onReady={onLakeReady}
        />
        <div className="absolute inset-x-0 top-[24%] px-6 text-center">
          <p className="font-display text-4xl sm:text-6xl leading-tight text-ink">
            Come say hello
          </p>
          <p className="mt-5 text-lg sm:text-xl text-ink flex justify-center gap-8">
            <a
              href="https://www.linkedin.com/in/krding"
              target="_blank"
              rel="noreferrer"
              className={inlineLink}
            >
              LinkedIn
            </a>
            <a
              href="https://github.com/kding60"
              target="_blank"
              rel="noreferrer"
              className={inlineLink}
            >
              GitHub
            </a>
          </p>
          {releaseLantern && (
            <button
              type="button"
              onClick={releaseLantern}
              className="mt-7 rounded-full border border-ink/35 px-5 py-2 text-ink hover:border-lantern hover:text-lantern transition-colors"
            >
              Release a lantern
            </button>
          )}
        </div>
      </footer>

      {expanded && (
        <Lightbox
          shots={expanded.shots}
          idx={shotIdx[expanded.id] ?? 0}
          onSelect={(idx) => selectShot(expanded.id, idx)}
          onClose={() => setExpandedId(null)}
        />
      )}
    </div>
  );
}
