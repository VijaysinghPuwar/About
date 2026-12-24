import { useState, useEffect, useCallback, useRef, forwardRef } from 'react';
import { createPortal } from 'react-dom';
import { Github, X, ExternalLink, ArrowRight, Search, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { onOpenProject, scrollToSection } from '@/lib/portfolio-events';
import { lockScroll } from '@/lib/scroll-lock';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { GITHUB_URL } from '@/lib/profile';
import { usesSkill } from '@/lib/skills';
import { cn } from '@/lib/utils';

interface Project {
  id: string;
  title: string;
  description: string;
  category: string;
  tech: string[];
  year: string;
  status: string;
  featured: boolean;
  keyResults: string[];
  /** `video` is a path on this site (/videos/<slug>), never a YouTube URL. */
  links: { github: string | null; writeup: string | null; demo: string | null; video?: string | null };
  image: string;
  tags: string[];
  /** The four cards carry these: one decision, followed from the problem to what it does not cover. */
  notes?: { constraint: string; choice: string; tested: string; limits: string };
}

const NOTE_LABELS = [
  ['constraint', 'The problem'],
  ['choice', 'What I chose'],
  ['tested', 'How it was tested'],
  ['limits', 'What it does not cover'],
] as const;

interface ProjectShowcaseProps {
  projects: Project[];
  /** Set when a skill in the matrix above is selected. */
  skillFilter?: { label: string; aliases: string[] } | null;
  onClearSkillFilter?: () => void;
}


/*
  Everything a project page says comes from src/data/projects.json.

  Two things used to sit beside it in this file and are gone. One was a table
  of longer descriptions that shadowed the JSON for a few entries and went on
  serving text the JSON had since corrected. The other was a "Show impact"
  toggle with a before/after list for four projects. Those lists were not
  measurements of anything: the cloud lab's "after" column listed MFA,
  CloudTrail and a custom VPC that the project does not contain, and the HTTP
  auditor's showed headers being enforced by a tool that only reports on them.
  A claim on this page has to be something the linked repository shows.
*/

// Database rows and projects.json label the same kind of work differently
// ('Automation' vs 'Security Automation', 'Python Tools' as its own bucket),
// which produced eight filter chips with near-duplicates. Collapse the synonyms
// at render time so the taxonomy stays clean without a data migration.
const CATEGORY_ALIASES: Record<string, string> = {
  'Automation': 'Security Automation',
  // Python Tools held desktop apps (TTS, the old VaultSnake), not security
  // tooling, so it folds into Application Development.
  'Python Tools': 'Application Development',
  'Systems': 'Research',
};
const normalizeCategory = (category: string) => CATEGORY_ALIASES[category] ?? category;

/** Group order in the index: security work first, then the rest. */
const CATEGORY_ORDER = [
  'Application Security',
  'Network Security',
  'Security Automation',
  'Cloud Security',
  'Threat Intelligence',
  'Application Development',
  'Research',
];
const categoryRank = (c: string) => {
  const i = CATEGORY_ORDER.indexOf(c);
  return i === -1 ? CATEGORY_ORDER.length : i;
};

/** What it is, in one sentence. The rest of the description is in the dialog. */
const firstSentence = (text: string) => /^.*?[.!?](?=\s|$)/.exec(text)?.[0] ?? text;

/** The demo link means different things; say which before the reader clicks. */
const demoLabel = (url: string) => {
  if (/youtu\.?be/.test(url)) return 'Watch video';
  if (/github\.com\/.+\/releases/.test(url)) return 'Download';
  return 'Visit site';
};
/** True on a device driven by a mouse or trackpad rather than a finger. */
const hasFinePointer = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(pointer: fine)').matches;

/**
 * How many case-study cards render inline. The rest live in the index modal.
 *
 * Six cards was a wall: by the third one a reader is skimming, and the two
 * strongest projects are no longer the ones being looked at. Three is what a
 * reader actually reads, and everything else stays one button away. Four,
 * not three: a 2×2 grid has no orphan, where the third card used to stretch
 * across the full width and read as a different kind of thing.
 */
const FEATURED_LIMIT = 4;

// Declaration order is the display order of the featured grid, so the headline
// project leads regardless of where it came from (database rows or projects.json).
//
// The first four are the cards, and they are the four the résumé names. The
// rest are case studies in order of how much checkable evidence each repo
// holds; they lead the index and fill the cards when a skill filter leaves
// fewer than four of the first group.
const FEATURED_ORDER = [
  'recap-verse', 'r2dock', 'breachscope', 'trustkart',
  'http-hardening-nmap-nse', 'automating-infosec', 'toc-extractor', 'spoonstill',
  'win-dev-sec-bootstrap', 'x86-64-assembly-lab', 'aws-cloud-security',
  'dual-isp-subnet-remediation', 'web-audio-tv',
];
const featuredIds = new Set(FEATURED_ORDER);
const featuredRank = (id: string) => {
  const i = FEATURED_ORDER.indexOf(id);
  return i === -1 ? Number.MAX_SAFE_INTEGER : i;
};

/*
  live         a public site anyone can open now
  released     installable builds on the repository's release page
  completed    a lab, tool or analysis that is finished; nothing is running
  in-progress  still being built
  archived     kept as a record

  Finished coursework used to be labelled SHIPPED, the same as a product with
  users.
*/
const statusLabel = (s: string) => s.replace(/-/g, ' ').toUpperCase();

export function ProjectShowcase({ projects, skillFilter, onClearSkillFilter }: ProjectShowcaseProps) {
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [indexOpen, setIndexOpen] = useState(false);
  const [indexQuery, setIndexQuery] = useState('');

  const bySkill = skillFilter
    ? projects.filter(p => usesSkill(p.tech, skillFilter.aliases))
    : projects;

  /* The category chips that used to narrow this are gone. Seven of them sat
     above three cards, and every one of them led to a shorter version of a
     list the reader had not finished reading. The skill cross-link below is
     the one filter that earns its place, because it answers a question the
     reader asked. */
  const filtered = bySkill;

  const featuredAll = filtered
    .filter(p => featuredIds.has(p.id))
    .sort((a, b) => featuredRank(a.id) - featuredRank(b.id));
  const featured = featuredAll.slice(0, FEATURED_LIMIT);

  // Everything in the current filter, case studies first, then the rest. This
  // is what the index modal lists. The page itself no longer carries it.
  const indexAll = [
    ...featuredAll,
    ...filtered.filter(p => !featuredIds.has(p.id)),
  ];

  const needle = indexQuery.trim().toLowerCase();
  const indexRows = needle
    ? indexAll.filter(p =>
        p.title.toLowerCase().includes(needle) ||
        p.description.toLowerCase().includes(needle) ||
        normalizeCategory(p.category).toLowerCase().includes(needle) ||
        (p.tech || []).some(t => t.toLowerCase().includes(needle)),
      )
    : indexAll;

  /* Thirty rows in one flat list gave no way in. Grouped by category, newest
     first inside each group, the index reads as a table of contents. */
  const indexGroups = Object.entries(
    indexRows.reduce<Record<string, Project[]>>((acc, p) => {
      (acc[normalizeCategory(p.category)] ??= []).push(p);
      return acc;
    }, {}),
  )
    .sort(([a], [b]) => categoryRank(a) - categoryRank(b))
    .map(([category, rows]) => [
      category,
      [...rows].sort((a, b) =>
        Number(b.year) - Number(a.year) || featuredRank(a.id) - featuredRank(b.id),
      ),
    ] as const);

  const closeModal = useCallback(() => setSelectedProject(null), []);
  const closeIndex = useCallback(() => { setIndexOpen(false); setIndexQuery(''); }, []);

  /** From the index into one project's detail. */
  const openFromIndex = useCallback((p: Project) => {
    setIndexOpen(false);
    setIndexQuery('');
    setSelectedProject(p);
  }, []);

  useEffect(() => onOpenProject(({ query }) => {
    const needle = query.toLowerCase();
    const hit =
      projects.find(p => p.id.toLowerCase() === needle) ??
      projects.find(p => p.title.toLowerCase().includes(needle));
    if (!hit) return;
    setIndexOpen(false);
    setSelectedProject(hit);
    scrollToSection('projects');
  }), [projects]);

  const indexRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  useDialogFocus(indexOpen, indexRef);
  useDialogFocus(!!selectedProject, detailRef);

  // Escape closes whichever layer is on top, and the page behind an open layer
  // stops scrolling. The wheel used to scroll the section under the overlay.
  useEffect(() => {
    if (!selectedProject && !indexOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (selectedProject) closeModal();
      else closeIndex();
    };
    window.addEventListener('keydown', handler);
    const unlock = lockScroll();
    return () => {
      window.removeEventListener('keydown', handler);
      unlock();
    };
  }, [selectedProject, indexOpen, closeModal, closeIndex]);

  return (
    <div>
      {/* Skill cross-link state, stated plainly. This is the site's best
          interaction, so the filtered state is spelled out rather than implied
          by a pill that could be mistaken for decoration. */}
      {skillFilter && (
        <div className="mb-6 flex flex-wrap items-center justify-center gap-3.5 font-mono text-[11.5px]">
          <span className="text-muted-dim">FILTERED BY</span>
          <span className="text-primary">{skillFilter.label}</span>
          <span className="text-muted-dim">
            {filtered.length} of {projects.length} indexed projects
          </span>
          <button
            onClick={onClearSkillFilter}
            className="tap-44 rounded-[5px] border border-border-strong px-2.5 py-1 font-mono text-[10.5px] text-muted-foreground transition-colors hover:border-primary hover:text-primary"
            aria-label={`Clear the ${skillFilter.label} filter`}
          >
            CLEAR
          </button>
        </div>
      )}

      {/* Tier one: deeply presented, two per row. */}
      {featured.length > 0 && (
        <div className="grid grid-cols-1 gap-4 wide:grid-cols-2">
          {featured.map((project, i) => (
            <FeaturedCard
              key={project.id}
              project={project}
              /* An odd count (a skill filter can leave three) still ends on a
                 full-width card rather than one sitting beside a gap. */
              className={i === featured.length - 1 && i % 2 === 0 ? 'wide:col-span-2' : undefined}
              onClick={() => setSelectedProject(project)}
            />
          ))}
        </div>
      )}

      {/* Tier two lives behind a button.

          Rendering all twenty-five as rows under the cards made the section
          feel endless. You scrolled past a wall of hairlines to reach the next
          heading. The full set now opens as a searchable index over the page,
          so the section has a bottom again and nothing is buried. */}
      {filtered.length === 0 && (
        <div className="py-16 text-center text-muted-foreground">No projects use that skill yet.</div>
      )}

      {/* One footer row, two exits.

          This used to be a centred button, then a full-width bordered panel
          reading "18+ public repositories" with a second button inside it,
          three stacked blocks closing a section that was already long. Both
          exits sit on one line now and the repository count rides on the link
          that goes there. */}
      <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
        {indexAll.length > featured.length && (
          <button
            onClick={() => setIndexOpen(true)}
            className="btn-outline inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-md px-5 text-[14px] font-medium sm:w-auto"
          >
            Browse all {indexAll.length} projects
            <span className="font-mono text-[11px] text-muted-dim">INDEX</span>
            <span className="font-mono" aria-hidden="true">&#8594;</span>
          </button>
        )}
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md px-5 text-[14px] font-medium text-muted-foreground transition-colors hover:text-primary sm:w-auto"
        >
          <Github className="h-4 w-4" aria-hidden="true" />
          All repositories on GitHub
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>

      {/* The two dialogs fade and rise with a CSS animation as they mount, and
          close at once. They used to be animated by framer-motion, which is
          what put that library (38 kB compressed) on the home page: nothing
          else there used it. */}

      {/* Index modal, the full set, searchable, one row per project.

          Portalled to <body>. The router's <main> carries `relative z-[1]`,
          which opens a stacking context: a `z-50` overlay rendered inside it
          still resolves under the `z-50` fixed navigation, so the nav sat on
          top of the dialog, undimmed and clickable. Escaping to the body puts
          both layers back in the same stacking context. */}
      {createPortal(
        indexOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-background/85 p-4 animate-in fade-in duration-150"
            onClick={closeIndex}
          >
            <div
              ref={indexRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label="All projects"
              className="panel relative flex h-full w-full flex-col rounded-none focus-visible:!outline-none animate-in fade-in slide-in-from-bottom-2 duration-150 md:h-auto md:max-h-[80vh] md:w-full md:max-w-3xl md:rounded-lg"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 border-b border-border p-5 sm:px-7">
                <div>
                  <div className="meta-label">Project index</div>
                  <h3 className="mt-2 text-[21px] font-semibold tracking-[-0.02em] text-foreground">
                    All {indexAll.length} projects
                  </h3>
                </div>
                <button
                  onClick={closeIndex}
                  aria-label="Close index"
                  className="tap-44 -mr-1.5 -mt-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              {/* The row shows focus, not the field. The field has no edge of
                  its own, so the site-wide focus ring drew a box in the middle
                  of the row around nothing. With focus inside, the rule under
                  the row and the icon take the accent instead. */}
              <div className="group/filter flex items-center gap-2.5 border-b border-border px-5 py-3 focus-within:border-primary sm:px-7">
                <Search className="h-4 w-4 shrink-0 text-muted-dim group-focus-within/filter:text-primary" aria-hidden="true" />
                <input
                  /* Focus the filter on a mouse, never on a finger. On a phone
                     that threw the software keyboard up the instant the
                     index opened, which covered the list the reader had just
                     asked to see, before they had typed anything. */
                  data-initial-focus={hasFinePointer() || undefined}
                  value={indexQuery}
                  onChange={e => setIndexQuery(e.target.value)}
                  placeholder="Filter by name, category or tech…"
                  aria-label="Filter projects"
                  className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[14px] text-foreground placeholder:text-muted-dim focus:ring-0 focus-visible:!outline-none"
                />
                <span className="shrink-0 font-mono text-[11px] text-muted-dim">
                  {indexRows.length}/{indexAll.length}
                </span>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-7">
                {indexGroups.map(([category, rows]) => (
                  <section key={category} aria-label={category}>
                    <h4 className="sticky top-0 z-[1] flex items-baseline justify-between border-b border-border bg-card pb-2 pt-5">
                      <span className="meta-label">{category}</span>
                      <span className="font-mono text-[10.5px] text-muted-dim">{rows.length}</span>
                    </h4>
                    {rows.map(project => (
                      <IndexRow
                        key={project.id}
                        project={project}
                        onClick={() => openFromIndex(project)}
                      />
                    ))}
                  </section>
                ))}
                {indexRows.length === 0 && (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    Nothing matches “{indexQuery}”.
                  </p>
                )}
              </div>
            </div>
          </div>
        ),
        document.body,
      )}

      {/* Detail modal, portalled for the same reason as the index above. */}
      {createPortal(
        selectedProject && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-background/85 p-4 animate-in fade-in duration-150"
            onClick={closeModal}
          >
            <div
              ref={detailRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label={selectedProject.title}
              /* `h-full w-full`, not `h-screen w-screen`. The overlay is a
                 padded flex box, so a 100vh child did not fit its 100vh−32px
                 content box: measured on a 390px phone the dialog ran to 708px
                 against a 700px viewport, hanging 8px off the bottom and
                 leaving no backdrop above or below to tap the dialog shut. The
                 index dialog above always sized itself this way; this matches. */
              className="panel relative flex h-full w-full flex-col overflow-hidden rounded-none focus-visible:!outline-none animate-in fade-in slide-in-from-bottom-2 duration-150 md:h-auto md:max-h-[85vh] md:w-full md:max-w-2xl md:rounded-lg"
              onClick={e => e.stopPropagation()}
            >
              {/* Header in flow, with the body scrolling under it, so the close
                  button stays put. It used to be `absolute` inside the element
                  that scrolls, which means it scrolled with the content: at
                  the bottom of a long project the X measured 68px above the top
                  of the screen. On a phone, with no Escape key and (see above)
                  no backdrop left to tap, getting out meant scrolling back up
                  first. The title also gets its full width back: it used to
                  hold 96px open (`pr-24`) for a cluster that never sat on the
                  same line as it, so the reservation only cost it wrapping. */}
              <div className="flex items-start justify-between gap-3 border-b border-border p-6 sm:p-8 sm:pb-6">
                <div className="min-w-0">
                  <div className="meta-label">{normalizeCategory(selectedProject.category)}</div>
                  <h3 className="mt-3 text-[21px] font-semibold leading-[1.2] tracking-[-0.02em] text-foreground sm:text-[24px]">
                    {selectedProject.title}
                  </h3>
                  <div className="mt-2 font-mono text-[11.5px] text-muted-dim">
                    {selectedProject.year} · {statusLabel(selectedProject.status)}
                  </div>
                </div>
                <button
                  onClick={closeModal}
                  aria-label="Close"
                  className="tap-44 -mr-1.5 -mt-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              {/* Takes focus when the dialog opens, so the arrow keys and Page
                  Down scroll the text straight away. */}
              <div tabIndex={-1} data-initial-focus className="min-h-0 flex-1 overflow-y-auto p-6 focus-visible:!outline-none sm:p-8">
                <p className="text-[14.5px] leading-[1.65] text-muted-foreground">
                  {selectedProject.description}
                </p>

                {/* The evidence comes before the claims. These used to sit at
                    the very end, under the topics and the stack, which on a
                    phone was several screens down. */}
                <div className="mt-5 flex flex-wrap gap-2.5">
                  {selectedProject.links.demo && (
                    <a
                      href={selectedProject.links.demo}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-outline inline-flex h-11 items-center gap-2 rounded-md px-4 text-[13.5px] font-medium"
                    >
                      {demoLabel(selectedProject.links.demo)} <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                  {/* Only ever set for a repository that is public on GitHub.
                      A private one carries null and renders nothing. */}
                  {selectedProject.links.github && (
                    <a
                      href={selectedProject.links.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-outline inline-flex h-11 items-center gap-2 rounded-md px-4 text-[13.5px] font-medium"
                    >
                      <Github className="h-4 w-4" aria-hidden="true" /> View source
                    </a>
                  )}
                  {/* A video plays on this site's own /videos page, in the
                      same tab. Linking out to youtu.be in a new tab failed
                      wherever the site runs inside a sandboxed frame (an
                      editor preview, an embed): the popup inherits the
                      sandbox, YouTube answers with a Cross-Origin-Opener-
                      Policy, and Chrome shows ERR_BLOCKED_BY_RESPONSE. */}
                  {selectedProject.links.video && (
                    <Link
                      to={selectedProject.links.video}
                      onClick={closeModal}
                      className="btn-outline inline-flex h-11 items-center gap-2 rounded-md px-4 text-[13.5px] font-medium"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" /> Watch video
                    </Link>
                  )}
                </div>

                <h4 className="meta-label mt-7">Key results</h4>
                <ul className="mt-3 flex flex-col gap-2.5">
                  {selectedProject.keyResults.map(r => (
                    <li key={r} className="flex gap-3 text-[14px] leading-[1.55] text-muted-foreground">
                      <span className="shrink-0 text-primary" aria-hidden="true">·</span>
                      {r}
                    </li>
                  ))}
                </ul>

                {selectedProject.notes && (
                  <section aria-label="One decision in detail" className="mt-7 border-t border-border pt-6">
                    <h4 className="meta-label">One decision in detail</h4>
                    <dl className="mt-3 flex flex-col gap-4">
                      {NOTE_LABELS.map(([key, label]) => (
                        <div key={key}>
                          <dt className="text-[14px] font-medium text-foreground">{label}</dt>
                          <dd className="mt-1 text-[14px] leading-[1.6] text-muted-foreground">
                            {selectedProject.notes?.[key]}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                )}

                <dl className="mt-7 border-t border-border pt-5">
                  <dt className="meta-label">Stack</dt>
                  <dd className="mt-2 text-[13px] leading-[1.6] text-muted-foreground">{selectedProject.tech.join(' · ')}</dd>
                </dl>

                {selectedProject.tags?.length > 0 && (
                  <ul className="mt-5 flex flex-wrap gap-1.5" aria-label="Topics">
                    {selectedProject.tags.map(t => (
                      <li key={t} className="rounded-[5px] border border-border px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                        {t}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        ),
        document.body,
      )}
    </div>
  );
}

/* ── Cards ── */

/**
 * Tier one.
 *
 * The old card gave title, description, tech tags, year and status roughly the
 * same weight, so nothing led. This one has a single focal point: the first key
 * result, set brighter and marked with an accent rule. That is the outcome, and
 * it is the reason to keep reading. Everything else is support.
 *
 * Stack and status used to be two full definition rows with a hairline each,
 * which cost about seventy vertical pixels a card and gave a stack list the same
 * structural weight as the outcome. They are one mono line and one word now.
 * The card is also `h-full` with the action row pushed down by `mt-auto`, so a
 * two-line title next to a one-line title no longer leaves a hole in the shorter
 * card, every footer in a row lands on the same baseline.
 */
const FeaturedCard = forwardRef<HTMLElement, { project: Project; onClick: () => void; className?: string }>(
  function FeaturedCard({ project, onClick, className }, ref) {
    const outcome = project.keyResults?.[0];
    const inProgress = project.status === 'in-progress';

    /* A plain article, deliberately.

       These cards used to fade and rise on mount. That was a third ambient
       effect on a page whose design allows two (the rule grid and the section
       fade-up), and the section fade-up already carries this whole block in.
       It was also load-bearing by accident: a card mounted after the first
       render, which is what happens when a skill filter is cleared, kept its
       `initial` styles and never ran the animation, so the third card sat at
       `opacity: 0` and simply did not appear. Content should not be invisible
       because an animation failed to start. */
    /* The whole card opens the project, and the thing that does it is a real
       button: "View details" below, stretched over the card with a
       pseudo-element. The card used to carry the click on the <article>
       itself, which a mouse could reach and nothing else could. There was no
       tab stop and no role, so the four projects the page leads with could
       not be opened from a keyboard or announced as openable. The GitHub link
       sits above the stretched area so it stays its own target. */
    return (
      <article
        ref={ref}
        className={cn(
          'panel panel-hover relative flex h-full flex-col rounded-lg p-5 focus-within:border-border-strong',
          className,
        )}
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="meta-label truncate">{normalizeCategory(project.category)}</span>
          <span className={`shrink-0 font-mono text-[10.5px] ${inProgress ? 'text-primary' : 'text-muted-dim'}`}>
            {project.year} · {statusLabel(project.status)}
          </span>
        </div>

        <h3 className="mt-2.5 text-[19px] font-semibold leading-[1.25] tracking-[-0.02em] text-foreground">
          {project.title}
        </h3>

        {/* Nothing here is cut off. Both of these were clamped to two lines,
            which on a phone ended the result the card leads with in "...". */}
        <p className="mt-2 text-[14px] leading-[1.55] text-muted-foreground">
          {firstSentence(project.description)}
        </p>

        {outcome && (
          <p className="mt-3.5 border-l-2 border-primary pl-3 text-[13px] leading-[1.5] text-foreground">
            {outcome}
          </p>
        )}

        {/* The bottom padding is the gap to the rule below. `mt-auto` on the
            footer collapses to nothing in the tallest card of a row, which
            left the stack sitting on the hairline. */}
        <p className="mt-3.5 truncate pb-4 font-mono text-[11px] text-muted-dim">
          {project.tech.slice(0, 4).join(' · ')}
        </p>

        <div className="mt-auto flex items-center justify-between gap-4 border-t border-border pt-3.5 text-[13.5px] font-medium">
          <button
            type="button"
            onClick={onClick}
            aria-label={`View details: ${project.title}`}
            className="flex items-center gap-2 text-primary after:absolute after:inset-0 after:rounded-lg"
          >
            View details <span className="font-mono" aria-hidden="true">&#8594;</span>
          </button>
          {project.links.github && (
            <a
              href={project.links.github}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${project.title} source on GitHub`}
              className="tap-44 relative z-[1] text-muted-dim transition-colors hover:text-primary"
            >
              <Github className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
        </div>
      </article>
    );
  });

/**
 * Tier two: name and what it is, then stack, then year and state. No card
 * chrome, one hairline. The one-line description is what makes a row worth
 * opening; a bare title like "cutmox" told the reader nothing.
 */
const IndexRow = forwardRef<HTMLButtonElement, { project: Project; onClick: () => void }>(
  function IndexRow({ project, onClick }, ref) {
    const inProgress = project.status === 'in-progress';
    return (
      <button
        ref={ref}
        type="button"
        onClick={onClick}
        className="group grid w-full grid-cols-1 items-center gap-1 border-b border-border py-3.5 text-left transition-colors hover:bg-card-elevated sm:grid-cols-[minmax(0,1fr)_140px_128px] sm:gap-5"
      >
        <span className="min-w-0">
          <span className="block text-[15px] font-medium text-foreground transition-colors group-hover:text-primary">
            {project.title}
          </span>
          <span className="mt-0.5 line-clamp-2 text-[13px] leading-[1.5] text-muted-foreground">
            {firstSentence(project.description)}
          </span>
        </span>
        <span className="truncate font-mono text-[11px] text-muted-dim">
          {project.tech.slice(0, 3).join(' · ')}
        </span>
        <span className={`whitespace-nowrap font-mono text-[11px] sm:text-right ${inProgress ? 'text-primary' : 'text-muted-foreground'}`}>
          {project.year} · {statusLabel(project.status)}
        </span>
      </button>
    );
  });
