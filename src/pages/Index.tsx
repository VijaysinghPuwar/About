import { useState, useCallback, useEffect, lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { PageHead } from '@/components/PageHead';
import { GitHubMark, LinkedInMark } from '@/components/BrandMarks';
import { TerminalHero } from '@/components/TerminalHero';
import { GitHubActivity } from '@/components/GitHubActivity';
import { SecurityDiagram } from '@/components/SecurityDiagram';
import { SectionReveal, SectionRule } from '@/components/SectionReveal';
import { onFilterSkill } from '@/lib/portfolio-events';
import { PROJECTS as allProjects } from '@/lib/projects';
import { GITHUB_URL, LINKEDIN_URL, META_DESCRIPTION, NAME, ROLE } from '@/lib/profile';

const SkillMatrix = lazy(() => import('@/components/SkillMatrix').then(m => ({ default: m.SkillMatrix })));
const ExperienceTimeline = lazy(() => import('@/components/ExperienceTimeline').then(m => ({ default: m.ExperienceTimeline })));
const ProjectShowcase = lazy(() => import('@/components/ProjectShowcase').then(m => ({ default: m.ProjectShowcase })));

/**
 * Section header.
 *
 * Every section used to be eyebrow + centred title + grid, which went monotone
 * by the third scroll. This takes an `align` so the rhythm can break: Work and
 * Capabilities lead centred because they introduce a wide grid, Journey runs
 * left so the page does not read as four identical slabs.
 *
 * `label` is optional. Journey omits it: the eyebrow said JOURNEY and the title
 * said "Experience & education", which is the same section named twice.
 */
function SectionHeader({
  label,
  title,
  blurb,
  align = 'center',
}: {
  label?: string;
  title: string;
  blurb?: string;
  align?: 'center' | 'left';
}) {
  const centred = align === 'center';
  return (
    <div className={centred ? 'mx-auto mb-9 max-w-[640px] text-center' : 'mb-9 max-w-[640px]'}>
      {label && <div className="section-heading">{label}</div>}
      <h2 className={`section-title ${label ? 'mt-3' : ''}`}>{title}</h2>
      {blurb && <p className="mt-3 text-[15px] text-muted-foreground">{blurb}</p>}
    </div>
  );
}

/**
 * Arriving from another page at `/#contact` (the command palette does this
 * from any other route). The sections are lazy, so the target may not exist
 * yet, and once it does, the sections above it are still mounting and pushing
 * it down: the GitHub strip in the hero, for one, grows when its data lands a
 * few seconds later. Hold the target under the bar for six seconds after it
 * appears, and let go as soon as the reader scrolls, taps, clicks or types.
 *
 * It used to let go after half a second of stillness. On a cold first visit
 * the page went still, the hook stopped, and then the late content pushed the
 * target 250px down. A tick where nothing moved costs nothing, so there is no
 * reason to stop early.
 */
function useScrollToHashOnArrival() {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    let waited = 0;
    let ticks = 0;
    const stop = () => window.clearInterval(timer);
    const timer = window.setInterval(() => {
      const el = document.getElementById(id);
      // The window starts once the target exists; on a slow connection the
      // lazy section can take seconds just to arrive. Ten seconds is the cap
      // on waiting for it.
      if (!el) {
        if (++waited > 100) stop();
        return;
      }
      if (++ticks > 60) return stop();
      const off = el.getBoundingClientRect().top - 72;
      if (Math.abs(off) > 4) {
        window.scrollTo({ top: window.scrollY + off, behavior: 'instant' as ScrollBehavior });
      }
    }, 100);
    // Any sign the reader has taken over ends the hold, so it never fights them.
    const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
    const userTookOver = () => stop();
    for (const e of events) window.addEventListener(e, userTookOver, { passive: true, once: true });
    return () => {
      stop();
      for (const e of events) window.removeEventListener(e, userTookOver);
    };
  }, []);
}

export default function Index() {
  useScrollToHashOnArrival();
  /* Selecting a skill filters the projects section to the work that uses it. */
  const [skillFilter, setSkillFilter] = useState<{ label: string; aliases: string[] } | null>(null);

  useEffect(() => onFilterSkill(({ label, aliases }) => {
    setSkillFilter({ label, aliases });
  }), []);

  const handleSelectSkill = useCallback((aliases: string[], label: string) => {
    setSkillFilter(prev => (prev?.label === label ? null : { label, aliases }));
    document.getElementById('projects')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  return (
    <div className="min-h-[100dvh]">
      <PageHead title={`${NAME} | ${ROLE}`} bare path="/" description={META_DESCRIPTION} type="profile" />
      {/* sr-only h1 establishes the page heading for SEO and screen readers; the visual hero is the terminal card */}
      <h1 className="sr-only">{`${NAME}, ${ROLE}`}</h1>

      {/* ═══════ HERO ═══════ */}
      <section id="home" aria-labelledby="home-heading" className="relative">
        <span id="home-heading" className="sr-only">Hero</span>

        <div className="page-gutter container mx-auto max-w-[1180px] pb-[clamp(60px,8vw,100px)] pt-[84px] sm:pt-[clamp(100px,13vh,140px)]">
          {/* Terminal left, schematic right. The right column is the proof the
              first screen previously had none of: what the work is, where it
              happens now, and whether he is available, all checkable. */}
          <div className="grid items-center gap-11 wide:grid-cols-[minmax(0,1.06fr)_minmax(0,1fr)] wide:gap-[clamp(40px,5vw,68px)]">
            {/* `min-w-0`: a grid item's automatic minimum size is its content's
                min-content width, and the terminal now prints command output
                unwrapped so its own scroller can keep the columns aligned. Left
                to itself the item would take that width and push the page
                sideways instead of letting the scroller do its job. */}
            <div className="min-w-0">
              <TerminalHero projects={allProjects} />

              {/* Signature row.

                  Spelled-out URLs were replaced by the owners' own marks. The
                  handle is the useful half of either address, but reading it
                  is not what anyone does with these: they are recognised, not
                  read, and the real glyph is recognised faster than any label.
                  The accessible name still carries the full handle, and the
                  title shows the address on hover for anyone who wants it. */}
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="GitHub: vijaysinghpuwar"
                  title="github.com/vijaysinghpuwar"
                  className="tap-44 text-muted-foreground transition-[color,transform] duration-200 ease-out hover:scale-110 hover:text-primary"
                >
                  <GitHubMark className="h-[19px] w-[19px]" />
                </a>
                <a
                  href={LINKEDIN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LinkedIn: vijaysinghpuwar"
                  title="linkedin.com/in/vijaysinghpuwar"
                  className="tap-44 text-muted-foreground transition-[color,transform] duration-200 ease-out hover:scale-110 hover:text-primary"
                >
                  <LinkedInMark className="h-[18px] w-[18px]" />
                </a>
              </div>
            </div>

            <SecurityDiagram />
          </div>
        </div>
      </section>

      {/* ═══════ WORK ═══════ */}
      <section id="projects" aria-label="Selected work" className="relative py-[clamp(52px,7vw,88px)]">
        <SectionRule />
        <SectionReveal className="page-gutter container mx-auto max-w-[1180px]">
          <SectionHeader
            label="Selected work"
            title="Projects"
            blurb="Live products, open-source tools and network labs."
          />

          <Suspense fallback={<div className="h-64" />}>
            <ProjectShowcase
              projects={allProjects}
              skillFilter={skillFilter}
              onClearSkillFilter={() => setSkillFilter(null)}
            />
          </Suspense>

          {/* The sign-in panel that used to sit here claimed the repositories
              and the resume were gated. Neither is: every repo link in the
              detail modal is a public GitHub URL and /resume and /resume.pdf
              are open routes. It was asking a recruiter to create an account
              for something already in front of them. */}
        </SectionReveal>
      </section>

      {/* ═══════ ACTIVITY ═══════ */}
      {/* Under the work, not over it. Between the hero and the projects it put
          three repository names, chosen by whatever was pushed last, ahead of
          the four projects chosen on purpose, and on a phone it pushed the
          first of them another 150px down. Not lazy: it holds its place from
          the first frame. See the component for the failure case. */}
      <GitHubActivity />

      {/* ═══════ JOURNEY ═══════ */}
      <section id="experience" aria-label="Experience and education" className="relative py-[clamp(52px,7vw,88px)]">
        <SectionRule />
        <SectionReveal className="page-gutter container mx-auto max-w-[1180px]">
          <SectionHeader
            align="left"
            title="Journey"
          />
          <Suspense fallback={<div className="h-64" />}>
            <ExperienceTimeline />
          </Suspense>
        </SectionReveal>
      </section>

      {/* ═══════ CAPABILITIES ═══════ */}
      {/* The certification marquee that used to sit here was cut: the same five
          certifications already render as cards at the end of the timeline
          above, and a scrolling copy of a list the reader has just seen is
          repetition, not reinforcement. */}
      <section id="skills" aria-label="Capabilities" className="relative py-[clamp(52px,7vw,88px)]">
        <SectionRule />
        <SectionReveal className="page-gutter container mx-auto max-w-[1180px]">
          <SectionHeader
            label="Capabilities"
            title="What I work with"
            blurb="The number is how many projects use a skill. Select one to filter the projects."
          />

          <Suspense fallback={<div className="h-64" />}>
            <SkillMatrix
              projects={allProjects}
              activeSkill={skillFilter?.label ?? null}
              onSelectSkill={handleSelectSkill}
            />
          </Suspense>
        </SectionReveal>
      </section>

      {/* ═══════ CONTACT ═══════ */}
      <section id="contact" aria-label="Contact" className="relative py-[clamp(52px,7vw,88px)]">
        <SectionRule />
        <SectionReveal className="page-gutter container mx-auto max-w-[1180px]">
          <div className="mx-auto max-w-[620px] text-center">
            <div className="section-heading">Contact</div>
            <h2 className="section-title mt-3">Open to systems and security engineering roles</h2>
            <p className="mt-3 text-[15px] text-muted-foreground">
              New York, NY or remote. Available from January 2027. A message on LinkedIn is the
              quickest way to reach me.
            </p>
          </div>

          {/* Three routes, none of them behind an account. There is no email
              address on the site in any form, for any visitor. */}
          <div className="mx-auto mt-8 grid max-w-[860px] gap-3 sm:grid-cols-3">
            <a
              href={LINKEDIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="panel panel-hover flex flex-col gap-1.5 rounded-lg border-primary px-[18px] py-4"
            >
              <span className="meta-label">LinkedIn</span>
              <span className="text-[15px] text-foreground">View my LinkedIn profile</span>
            </a>
            <Link to="/resume" className="panel panel-hover flex flex-col gap-1.5 rounded-lg px-[18px] py-4">
              <span className="meta-label">Résumé</span>
              <span className="text-[15px] text-foreground">Read it, or download the PDF</span>
            </Link>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="panel panel-hover flex flex-col gap-1.5 rounded-lg px-[18px] py-4"
            >
              <span className="meta-label">GitHub</span>
              <span className="text-[15px] text-foreground">See the source code</span>
            </a>
          </div>
        </SectionReveal>
      </section>
    </div>
  );
}
