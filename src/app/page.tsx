"use client";

import React, { useEffect, useRef, useState } from "react";
import { EmailLink } from "@/components/EmailLink";
import { Lightbox } from "@/components/Lightbox";
import {
  NightLake,
  type LakeActions,
  type MoonVisit,
} from "@/components/NightLake";
import { PhaseMoon, type Phase } from "@/components/PhaseMoon";
import { ProjectSection } from "@/components/ProjectSection";
import { glide } from "@/lib/glide";
import { PROJECTS } from "@/lib/projects";
import { loadLazyPictures } from "@/lib/warm";

const HERO_LAKE = 0.36;
const CLOSING_LAKE = 0.42;

// The moon grows from the first of these to the latest, and is not full yet
const EXPERIENCE: {
  moon: Phase;
  company: string;
  role: string;
  years: string;
  points: string[];
  workedWith: string;
}[] = [
  {
    moon: "gibbous",
    company: "Amazon Prime Video",
    role: "Software Engineer",
    years: "July 2025 to now",
    points: [
      "Launched the emails that tell Prime Video customers about new titles they’re likely to watch. Scaled our backend to handle the platform’s largest targeting workload, and added machine learning scoring.",
      "Cut the time to update a campaign from 4 days to 5 minutes by moving 100+ settings out of static files and into a cached DynamoDB store.",
      "Helped switch push notifications to real-time ML predictions. I wrote Apache Spark jobs and owned the load tests and worldwide rollout.",
      "Built an AI agent that triages on-call alerts and digs through logs, and another that turns A/B test results into reports for product managers.",
    ],
    workedWith: "AWS (Step Functions and DynamoDB) and Apache Spark",
  },
  {
    moon: "half",
    company: "Peraton",
    role: "Software Engineer",
    years: "May 2023 to July 2025",
    points: [
      "Modernized an older system as its main full-stack engineer, standardized REST APIs across teams and earned a promotion.",
      "Built Angular dashboards and form workflows for data entry and reporting, with C# and .NET microservices and tuned SQL behind them.",
      "Helped cut code smells by 18% by running tests and fixing flagged issues, and mentored a new engineer.",
    ],
    workedWith: "Angular, C#, .NET and SQL",
  },
];

const EDUCATION = [
  ["Georgia Institute of Technology, 2025", "M.S. in Computer Science, Machine Learning"],
  ["University of California, Santa Cruz, 2023", "B.S. in Computer Science, summa cum laude"],
];

const STACK = [
  ["Languages", "Python, TypeScript, Java, C#, SQL, Scala, C++, Swift"],
  ["Frontend", "React, Next.js, Angular, TanStack Query, Tailwind CSS, SwiftUI"],
  ["Backend and data", ".NET, Node.js, PostgreSQL, DynamoDB, Apache Spark, Drizzle ORM, Supabase"],
  ["Machine learning", "PyTorch, TensorFlow, scikit-learn, Pandas, NumPy"],
  ["Cloud and testing", "AWS, Docker, Linux, Vitest, Playwright"],
];

const inlineLink =
  "underline decoration-inkMuted/50 underline-offset-[6px] hover:decoration-lantern transition-colors";

const lakeButton =
  "sr-only focus:not-sr-only focus:absolute focus:left-1/2 focus:-translate-x-1/2 focus:top-20 focus:z-10 focus:px-4 focus:py-2 focus:rounded-full focus:bg-lantern focus:text-ground focus:font-semibold";

/** The names of the moon's guests, written along its lower edge. */
function MoonNames({ visit }: { visit: MoonVisit | null }) {
  const names = "Chang’e and the Jade Rabbit";
  const size = visit ? Math.max(18, Math.min(23, visit.radius * 0.18)) : 0;
  // The letters stand on the line, so it runs a letter's height outside the moon
  const reach = visit ? visit.radius + size * 1.05 : 0;
  return (
    <div role="status">
      {visit && (
        <svg
          role="img"
          aria-label={names}
          width="1"
          height="1"
          className="moon-names absolute overflow-visible pointer-events-none font-display"
          style={{ left: `calc(50% + ${visit.x}px)`, top: visit.y }}
        >
          <path id="under-moon" d={`M${-reach} 0A${reach} ${reach} 0 0 0 ${reach} 0`} fill="none" />
          <text fill="#f3e3bd" fontSize={size} letterSpacing="0.06em" textAnchor="middle">
            <textPath href="#under-moon" startOffset="50%">
              {names}
            </textPath>
          </text>
        </svg>
      )}
    </div>
  );
}

/** A title with what belongs to it, and for a part of the way here the moon as it stood then. */
function Chapter({
  as: Heading = "h3",
  title,
  aside,
  moon,
  children,
}: {
  as?: "h2" | "h3";
  title: string;
  aside?: React.ReactNode;
  moon?: Phase;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`grid grid-cols-[1fr_auto] lg:grid-cols-12 items-start gap-x-6 lg:gap-x-10 ${
        aside ? "gap-y-6" : "gap-y-3"
      }`}
    >
      <div className="lg:col-span-4">
        <Heading className="font-display text-[1.75rem] sm:text-4xl leading-tight text-ink">
          {title}
        </Heading>
        {aside && <div className="mt-2 text-inkMuted">{aside}</div>}
      </div>
      {moon && (
        <PhaseMoon phase={moon} className="lg:col-span-2 w-16 sm:w-24 lg:w-[7.25rem]" />
      )}
      <div className="col-span-2 lg:col-start-7 lg:col-span-6">{children}</div>
    </div>
  );
}

export default function PortfolioPage() {
  const [shotIdx, setShotIdx] = useState<Record<string, number>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pastHero, setPastHero] = useState(false);

  // Each lake hands these over once it is drawn; without them there are no buttons
  const [heroLake, setHeroLake] = useState<LakeActions | null>(null);
  const [closingLake, setClosingLake] = useState<LakeActions | null>(null);
  const [visit, setVisit] = useState<MoonVisit | null>(null);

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

  useEffect(loadLazyPictures, []);

  const selectShot = (id: string, idx: number) =>
    setShotIdx((prev) => ({ ...prev, [id]: idx }));

  const expanded = PROJECTS.find((p) => p.id === expandedId);

  return (
    <div className="min-h-screen">
      <a
        href="#experience"
        onClick={glide}
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-4 focus:z-[60] focus:px-4 focus:py-2 focus:rounded-full focus:bg-lantern focus:text-ground focus:font-semibold"
      >
        Skip to experience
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
              href="#experience"
              onClick={glide}
              className="hover:text-lantern transition-colors"
            >
              Experience
            </a>
            <a
              href="#projects"
              onClick={glide}
              className="hover:text-lantern transition-colors"
            >
              Projects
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
            onReady={setHeroLake}
            onVisit={setVisit}
          />
          {/* For the keyboard: seen only while they have the focus */}
          {heroLake && (
            <div>
              <button type="button" onClick={heroLake.touchMoon} className={lakeButton}>
                Touch the moon
              </button>
              <button type="button" onClick={heroLake.release} className={lakeButton}>
                Release a lantern
              </button>
            </div>
          )}
          <MoonNames visit={visit} />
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
          <div className="absolute inset-x-0 bottom-0 pb-8 sm:pb-12 px-4 sm:px-6 text-center">
            <p className="hero-intro text-lg sm:text-[1.375rem] leading-[1.45] text-ink">
              <span className="block text-balance">
                I’m a software engineer at Amazon Prime Video.
              </span>
              {/* Quieter than the job, which is what most visitors came to see */}
              <span className="block mt-2.5 sm:mt-2 text-balance text-base sm:text-[1.1875rem] text-inkMuted">
                Outside of work, I’m usually cooking, working&nbsp;out or building an app I wish existed.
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
          id="experience"
          className="moonlit page-width pt-24 sm:pt-36"
        >
          <h2 className="font-display text-[2.75rem] sm:text-6xl leading-none text-ink">
            Experience
          </h2>
          <div className="mt-12 sm:mt-16 space-y-16 sm:space-y-24">
            {EXPERIENCE.map((job) => (
              <Chapter
                key={job.company}
                moon={job.moon}
                title={job.company}
                aside={
                  <>
                    <p>{job.role}</p>
                    <p>{job.years}</p>
                  </>
                }
              >
                <ul className="space-y-4 text-lg leading-relaxed text-ink/90">
                  {job.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
                <p className="mt-5 leading-relaxed text-inkMuted">
                  <span className="text-ink">Worked with</span> {job.workedWith}.
                </p>
              </Chapter>
            ))}
            <Chapter moon="crescent" title="Education">
              <dl className="space-y-4 sm:text-lg leading-relaxed">
                {EDUCATION.map(([school, degree]) => (
                  <div key={school}>
                    <dt className="text-ink/90">{school}</dt>
                    <dd className="text-inkMuted">{degree}</dd>
                  </div>
                ))}
              </dl>
            </Chapter>
            <Chapter title="Award">
              <div className="sm:text-lg leading-relaxed">
                <p className="text-ink/90">
                  First place, 2024 Cisco HackAIthon @Catalyst
                </p>
                <p className="text-inkMuted">
                  Won among university teams with the Webex AI Speech Assistant, which gives live feedback on your clarity, tone, pacing and body language.
                </p>
              </div>
            </Chapter>
          </div>
        </section>

        <section
          id="projects"
          aria-label="Projects"
          className="page-width pt-8 sm:pt-12"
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
          aria-label="What I work with"
          className="moonlit page-width pt-32 sm:pt-48 pb-24 sm:pb-32"
        >
          <div className="space-y-16 sm:space-y-24">
            <Chapter as="h2" title="What I work with">
              <dl className="space-y-4 sm:pt-1.5">
                {STACK.map(([area, tools]) => (
                  <div key={area} className="sm:grid sm:grid-cols-[10rem_1fr] gap-6">
                    <dt className="text-ink">{area}</dt>
                    <dd className="text-inkMuted leading-relaxed">{tools}</dd>
                  </div>
                ))}
              </dl>
            </Chapter>
          </div>
        </section>
      </main>

      {/* The page ends back at the lake */}
      <footer className="relative h-[70svh] min-h-[460px] max-h-[820px] overflow-hidden night-sky touchable">
        <NightLake
          shore={CLOSING_LAKE}
          paused={Boolean(expanded)}
          onReady={setClosingLake}
        />
        <div className="absolute inset-x-0 top-[24%] px-6 text-center">
          <p className="font-display text-4xl sm:text-6xl leading-tight text-ink">
            Come say hello
          </p>
          <p className="mt-5 text-lg sm:text-xl text-ink flex flex-wrap justify-center gap-x-8 gap-y-3">
            {/* On a phone the whole address needs a line of its own, between the lanterns */}
            <span className="max-sm:has-[a]:basis-full">
              <EmailLink className={inlineLink} onShow={closingLake?.release} />
            </span>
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
              className={`max-sm:hidden ${inlineLink}`}
            >
              GitHub
            </a>
          </p>
          {closingLake && (
            <button
              type="button"
              onClick={closingLake.release}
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
