import { Download } from 'lucide-react';
import { PageHead } from '@/components/PageHead';
import { CITY, GITHUB_URL, LINKEDIN_URL, NAME, ROLE } from '@/lib/profile';

/**
 * Web resume.
 *
 * Content is transcribed from the canonical PDF at /resume.pdf and must not
 * drift from it: a recruiter who reads this page and then downloads the PDF
 * should find the same claims, in the same order. Nothing here is inferred or
 * generated. The PDF is printed from scripts/resume/resume.html (see the
 * command there); change both together.
 *
 * Neither this page nor the PDF carries a phone number or an email address.
 * Both are public documents, and anything printed on them is collected by
 * scrapers within days. LinkedIn is the way to make contact.
 * `scripts/verify/content-test.mjs` compares the page, the HTML and the PDF.
 */

const PROFILE =
  'Systems and security engineer. Ran 150+ Windows and Linux servers on premises and in AWS and Azure at R. S. Infotech, managed Active Directory and MFA, and investigated incidents in Splunk. Interned at the MTA in summer 2026, handling access requests, Cisco switching and incidents for a 24/7 rail operation. Writes software in Python, C#, Go and Rust. M.S. in Cybersecurity at Pace University, December 2026 (3.92 GPA). CompTIA Security+ and CySA+, Cisco CCNA.';

const SKILLS: { label: string; items: string }[] = [
  { label: 'Systems & Cloud', items: 'Windows Server, Linux, AWS, Microsoft Azure, Docker, Terraform' },
  { label: 'Identity & Security', items: 'Active Directory, Group Policy, Duo MFA, Zscaler ZPA, Splunk (SPL), OWASP ZAP, Burp Suite, Nessus' },
  { label: 'Networking', items: 'Cisco IOS and Catalyst, VLANs, OSPF, BGP, DNS, DHCP' },
  { label: 'Languages', items: 'Python, C# (.NET), Go, Rust, Java, TypeScript, SQL, PowerShell, Bash' },
  { label: 'Frameworks & Data', items: 'FastAPI, Spring Boot, React, Tauri, PostgreSQL, MongoDB, Redis, Cloudflare R2' },
  { label: 'Delivery & Support', items: 'GitHub Actions, GitLab CI, ServiceNow, Power Automate, SharePoint' },
];

interface Role {
  org: string;
  title: string;
  period: string;
  location: string;
  bullets: string[];
}

const EXPERIENCE: Role[] = [
  {
    org: 'Metropolitan Transportation Authority (MTA)',
    title: 'Emerging Talent Intern',
    period: 'Jun 2026 – Aug 2026',
    location: 'New York, NY',
    bullets: [
      'Resolved incidents and service requests in ServiceNow for a 24/7 rail operation, tracing faults across applications, networks, access and hosts, and wrote the operator runbook the team now works from.',
      'Processed access requests for Active Directory groups, Duo MFA and Zscaler ZPA against policy.',
      'Supported Cisco Catalyst switching, including VLANs and access and trunk ports, verified addressing and port assignments, and troubleshot OSPF and BGP routing on production devices.',
      'Built a Python NTP clock-correction service for a Rail Control Center workstation, with dry-run mode, elevation checks and rotating logs.',
      'Built an IT request intake system with Microsoft Forms, Power Automate and SharePoint, and caught a defect writing incorrect values before release.',
      'Installed, cabled and decommissioned servers, thin clients and telephony equipment.',
    ],
  },
  {
    org: 'R. S. Infotech',
    title: 'System Engineer',
    period: 'Feb 2023 – Aug 2024',
    location: 'Vadodara, India',
    bullets: [
      'Ran 150+ Windows and Linux servers on premises and in AWS and Azure. Patched them, handled OS imaging, build baselines, and DNS and DHCP administration, and tested backup and disaster recovery.',
      'Managed Active Directory, including Group Policy, privileged group reviews, MFA enrollment, onboarding and offboarding.',
      'Investigated incidents in Splunk by correlating Windows event logs and network traffic, wrote SPL queries for failed authentication and suspicious activity, and tuned IDS/IPS and firewall rules to cut false positives.',
      'Triaged SonarQube, OWASP ZAP, Burp Suite and Nessus findings and added security checks to GitLab CI.',
      'Automated compliance checks, log review and inventory in Python, PowerShell and Bash.',
    ],
  },
  {
    org: 'L&T-Sargent & Lundy Limited',
    title: 'Systems Intern',
    period: 'Jan 2023 – Apr 2023',
    location: 'Vadodara, India',
    bullets: [
      'Performed HVAC heat load calculations and duct sizing, designed duct layouts and technical drawings in AutoCAD, and wrote technical reports with design recommendations.',
    ],
  },
  {
    org: 'Elecon Engineering Company',
    title: 'Design Intern',
    period: 'Jun 2022 – Jul 2022',
    location: 'Anand, India',
    bullets: [
      'Produced AutoCAD drawings and bills of materials for gear manufacturing, ran quality control checks against drawing specifications and tolerances, and reported on design and production findings.',
    ],
  },
];

interface ResumeProject {
  name: string;
  /** Printed on the PDF's title row; made clickable here. */
  links: { href: string; label: string }[];
  bullets: string[];
}

const PROJECTS: ResumeProject[] = [
  {
    name: 'Recap Verse and Web Audio TV',
    links: [
      { href: 'https://recapverse.com', label: 'recapverse.com' },
      { href: 'https://webaudiotv.com', label: 'webaudiotv.com' },
    ],
    bullets: [
      'Built and run Recap Verse, a web app that turns manga panels into narrated videos, in Python, FastAPI, MongoDB and Next.js. It uses three LLM providers, AES-GCM encryption for user API keys, ownership checks on every route and deduplicated payment webhooks, with 2,000+ automated tests in CI on every pull request.',
      'Built and run Web Audio TV, an audiobook streaming site on React, PostgreSQL and Supabase with row-level security. It serves about 24 GB of audio a day through a Cloudflare Worker that checks signed tickets.',
    ],
  },
  {
    name: 'R2Dock: Desktop Client for Cloudflare R2',
    links: [
      { href: 'https://github.com/VijaysinghPuwar/R2Dock', label: 'github.com/VijaysinghPuwar/R2Dock' },
    ],
    bullets: [
      'Open-source desktop client in Rust, Tokio, Tauri 2 and React for Windows, macOS and Linux. Multipart uploads are checksummed, journaled to disk and resume after a crash, and secrets stay in the OS keychain. About 630 automated tests run in CI on all three systems.',
    ],
  },
  {
    name: 'TrustKart: Full-Stack Store',
    links: [
      { href: 'https://trustkart-xi.vercel.app', label: 'trustkart-xi.vercel.app' },
    ],
    bullets: [
      'Store with 1,260+ products in Java 21, Spring Boot 4, PostgreSQL 17, Redis and React. Checkout is one transaction with one-time order keys and a fixed stock-lock order. In a local race test, 12 shoppers went for the last 3 units: 3 sold, 9 were rejected. 120+ server tests run against real PostgreSQL and Redis.',
    ],
  },
  {
    name: 'BreachScope and AWS Hardening Lab',
    links: [
      { href: 'https://github.com/VijaysinghPuwar/BreachScope', label: 'github.com/VijaysinghPuwar/BreachScope' },
    ],
    bullets: [
      'Live threat intelligence map with a Go API and a React and TypeScript front end, built on six public feeds. A local load test served 20,000 requests with zero errors.',
      'Terraform for a hardened EC2 environment with Security Groups, NACLs, VPC Flow Logs, IMDSv2 and CloudWatch, checked in CI by terraform test, TFLint and Checkov. Not yet deployed to a live account.',
    ],
  },
  {
    name: 'DC1: Data Center Network Lab',
    links: [
      { href: 'https://github.com/VijaysinghPuwar/enterprise-datacenter-network-lab', label: 'github.com/VijaysinghPuwar/enterprise-datacenter-network-lab' },
    ],
    bullets: [
      '22-device data center network in Cisco Packet Tracer with dual cores, eBGP to two ISPs and a four-zone ASA firewall. Tested by cutting links and powering off core switches while traffic was running.',
    ],
  },
];

const EDUCATION = [
  {
    school: 'Pace University',
    degree: 'Master of Science in Cybersecurity (GPA: 3.92)',
    period: 'Jan 2025 – Dec 2026',
    location: 'New York, NY',
  },
  {
    school: 'G H Patel College of Engineering & Technology',
    degree: 'Bachelor of Engineering in Mechanical Engineering',
    period: 'Jun 2019 – Aug 2023',
    location: 'Anand, India',
  },
];

const CERTIFICATIONS = [
  'CompTIA Security+',
  'CompTIA CySA+',
  'Cisco CCNA',
  'Google Cybersecurity Certificate',
  'Google AI Essentials',
];

/** Section heading plus the hairline rule the print layout also uses. */
function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="section-heading pb-2 mb-5 border-b border-border">
      {children}
    </h2>
  );
}

/** Title on the left, dates/location on the right; stacks on narrow screens. */
function EntryHead({ left, right }: { left: React.ReactNode; right: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
      <div className="min-w-0">{left}</div>
      <div className="shrink-0 text-xs text-muted-foreground font-mono sm:text-right">{right}</div>
    </div>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="mt-2.5 space-y-1.5">
      {items.map(b => (
        <li key={b} className="flex gap-2.5 text-sm leading-relaxed text-muted-foreground">
          <span aria-hidden="true" className="mt-[0.55rem] h-1 w-1 shrink-0 rounded-full bg-primary/70" />
          <span>{b}</span>
        </li>
      ))}
    </ul>
  );
}

export default function Resume() {
  return (
    /* pt-24, not py-14: the navigation is fixed and 64px tall, so 56px of
       top padding put the name behind it, and the bar is transparent at the
       top of the page, so the two simply overlapped. */
    <div className="pb-14 pt-24 sm:pb-20 sm:pt-28">
      <PageHead
        title="Résumé"
        path="/resume"
        description="Résumé of Vijaysingh Puwar, systems and security engineer in New York. Windows and Linux servers, Active Directory, AWS, Azure, Cisco networks and Splunk. M.S. Cybersecurity, Pace University. Security+, CySA+, CCNA."
      />

      {/* The site's gutter, so this page's left edge is the bar's and the
          footer's. It had its own 16px padding and sat 4px left of both. */}
      <article className="page-gutter container mx-auto max-w-3xl">
        {/* ── Header ── */}
        <header className="mb-10">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            {NAME}
          </h1>
          {/* Two statements, on two lines where they do not fit on one. As a
              single string joined by a bar it broke after the bar on a phone,
              leaving the separator hanging at the end of the first line. */}
          <p className="mt-1 text-base font-medium text-primary sm:text-lg">
            <span className="block sm:inline">{ROLE}</span>
            <span className="hidden sm:inline" aria-hidden="true"> | </span>
            <span className="block sm:inline">M.S. Cybersecurity, Pace University</span>
          </p>

          {/* Each item is 36px tall, so on a phone the three links are
              targets and not 20px lines of text. */}
          <div className="mt-3 flex flex-wrap items-center gap-x-5 text-sm text-muted-foreground">
            <span className="inline-flex h-9 items-center">{CITY}</span>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center underline-offset-4 hover:text-foreground hover:underline"
            >
              GitHub
            </a>
            <a
              href={LINKEDIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center underline-offset-4 hover:text-foreground hover:underline"
            >
              LinkedIn
            </a>
          </div>

          <p className="mt-4 text-sm sm:text-base leading-relaxed text-muted-foreground">
            {PROFILE}
          </p>

          <a
            href="/resume.pdf"
            download
            className="print:hidden mt-6 inline-flex items-center justify-center h-10 px-5 rounded-md text-sm font-medium gradient-btn"
          >
            <Download className="w-4 h-4 mr-2" aria-hidden="true" />
            Download PDF
          </a>
        </header>

        {/* Section order follows the PDF: skills, experience, projects,
            education, certifications. */}

        {/* ── Technical Skills ── */}
        <section className="mb-10">
          <SectionHeading>Technical Skills</SectionHeading>
          <dl className="space-y-3">
            {SKILLS.map(s => (
              <div key={s.label} className="sm:flex sm:gap-4">
                <dt className="text-sm font-semibold text-foreground sm:w-56 sm:shrink-0">
                  {s.label}
                </dt>
                <dd className="text-sm leading-relaxed text-muted-foreground">{s.items}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* ── Experience ── */}
        <section className="mb-10">
          <SectionHeading>Experience</SectionHeading>
          <div className="space-y-7">
            {EXPERIENCE.map(role => (
              <div key={`${role.org}-${role.title}`}>
                <EntryHead
                  left={
                    <>
                      <h3 className="text-base font-semibold text-foreground">{role.title}</h3>
                      <p className="text-sm text-muted-foreground">{role.org}</p>
                    </>
                  }
                  right={
                    <>
                      <div>{role.period}</div>
                      <div>{role.location}</div>
                    </>
                  }
                />
                <Bullets items={role.bullets} />
              </div>
            ))}
          </div>
        </section>

        {/* ── Projects ── */}
        <section className="mb-10">
          <SectionHeading>Projects</SectionHeading>
          <div className="space-y-7">
            {PROJECTS.map(p => (
              <div key={p.name}>
                {/* Name on the left, links on the right, as on the PDF's
                    title row; the links drop under the name on a phone. */}
                <EntryHead
                  left={<h3 className="text-base font-semibold text-foreground">{p.name}</h3>}
                  right={
                    <div className="flex flex-wrap gap-x-3 sm:justify-end">
                      {p.links.map(l => (
                        <a
                          key={l.href}
                          href={l.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-8 items-center break-all text-primary underline-offset-4 hover:underline"
                        >
                          {l.label}
                        </a>
                      ))}
                    </div>
                  }
                />
                <Bullets items={p.bullets} />
              </div>
            ))}
          </div>
        </section>

        {/* ── Education ── */}
        <section className="mb-10">
          <SectionHeading>Education</SectionHeading>
          <div className="space-y-5">
            {EDUCATION.map(e => (
              <EntryHead
                key={e.school}
                left={
                  <>
                    <h3 className="text-base font-semibold text-foreground">{e.school}</h3>
                    <p className="text-sm text-muted-foreground">{e.degree}</p>
                  </>
                }
                right={
                  <>
                    <div>{e.period}</div>
                    <div>{e.location}</div>
                  </>
                }
              />
            ))}
          </div>
        </section>

        {/* ── Certifications ── */}
        <section>
          <SectionHeading>Certifications</SectionHeading>
          {/* Spaced, not separated. Each item used to carry a trailing bar,
              so every line of the wrap ended on one. */}
          <ul className="flex flex-wrap gap-x-6 gap-y-1.5 text-sm">
            {CERTIFICATIONS.map(c => (
              <li key={c} className="font-semibold text-foreground">{c}</li>
            ))}
          </ul>
        </section>
      </article>
    </div>
  );
}
