/*
  Experience and education as one run of cable, newest first. Blue is work and
  yellow is study, the way the racks above use colour to say what a cable is.

  Roles, dates and lines are LinkedIn's: change them there first. The résumé
  carries the detail, so nothing here opens.
*/
import { Link } from 'react-router-dom';
import { usePauseOffscreen } from '@/hooks/usePauseOffscreen';
import { cn } from '@/lib/utils';
import { SUMMARY } from '@/lib/profile';

interface Stop { dates: string; title: string; org: string; line: string; study?: boolean }

const STOPS: Stop[] = [
  { dates: 'Jun to Aug 2026', title: 'Emerging Talent Intern', org: 'Metropolitan Transportation Authority', line: 'Access requests, Cisco switching and incidents for a 24/7 rail operation.' },
  { dates: 'Jan 2025 to Dec 2026', title: 'M.S. Cybersecurity', org: 'Pace University', line: 'GPA 3.92. Network defense, penetration testing and secure software.', study: true },
  { dates: 'Feb 2023 to Aug 2024', title: 'System Engineer', org: 'R. S. Infotech', line: 'Ran 150+ Windows and Linux servers on premises and in AWS and Azure.' },
  { dates: 'Jan to Apr 2023', title: 'Systems Intern', org: 'L&T-Sargent & Lundy Limited', line: 'Heat load calculations, duct design and AutoCAD drawings.' },
  { dates: 'Jun to Jul 2022', title: 'Design Intern', org: 'Elecon Engineering Company', line: 'AutoCAD drawings and quality checks for gear manufacturing.' },
  { dates: 'Jun 2019 to Aug 2023', title: 'B.E. Mechanical Engineering', org: 'G H Patel College of Engineering and Technology', line: 'Engineering design, manufacturing and mathematics.', study: true },
];

const CERTIFICATIONS = ['CompTIA Security+', 'CompTIA CySA+', 'Cisco CCNA', 'Google Cybersecurity Certificate', 'Google AI Essentials'];

export function Experience() {
  const certifications = usePauseOffscreen<HTMLUListElement>();
  return (
    <section id="experience" aria-labelledby="experience-title" className="relative z-[3] scroll-mt-[-4.5rem] bg-background py-[clamp(72px,10vw,140px)]">
      <div className="page-gutter mx-auto grid max-w-[1600px] gap-12 wide:grid-cols-[minmax(0,34%)_minmax(0,1fr)] wide:gap-[4vw] short:grid-cols-1">
        <div>
          <div className="wide:sticky wide:top-28 short:static">
            <h2 id="experience-title" className="section-title">Experience</h2>
            <p className="mt-5 max-w-[36ch] text-[17px] leading-[1.5] text-muted-foreground">{SUMMARY}</p>
            <h3 className="mt-9 text-[15px] font-semibold">Certifications</h3>
            <ul ref={certifications} className="mt-3 flex max-w-[420px] flex-wrap gap-2">
              {CERTIFICATIONS.map(c => <li key={c} className="tape">{c}</li>)}
              <li className="inline-flex items-center gap-2 rounded-[3px] border border-dashed border-border-strong px-2.5 py-1 text-[14px] font-medium text-muted-foreground">
                <svg viewBox="0 0 14 14" aria-hidden="true" className="h-4 w-4 shrink-0 animate-spin [animation-duration:2.2s] reduced:animate-none">
                  <circle cx="7" cy="7" r="5.6" fill="none" stroke="hsl(var(--border-strong))" strokeWidth="2" />
                  <circle cx="7" cy="7" r="5.6" fill="none" stroke="hsl(var(--signal))" strokeWidth="2" strokeLinecap="round" strokeDasharray="9 26" />
                </svg>
                CCNP Enterprise, in progress
              </li>
            </ul>
            <Link to="/resume" className="link mt-8 inline-flex h-11 items-center text-[16px] font-semibold">Read the full résumé</Link>
          </div>
        </div>

        <ol>
          {STOPS.map((s, i) => {
            const colour = s.study ? 'bg-[hsl(var(--cable-study))]' : 'bg-[hsl(var(--cable-work))]';
            return (
              <li key={s.title} className="relative grid gap-x-10 pb-11 pl-9 last:pb-0 sm:grid-cols-[170px_minmax(0,1fr)] sm:pl-12">
                {/* The cable, then the plug at the head of each stop. */}
                <span aria-hidden="true" className={cn('absolute left-[7px] top-4 w-[6px]', colour, i === STOPS.length - 1 ? 'bottom-0 rounded-b-full' : '-bottom-3')} />
                <span aria-hidden="true" className="absolute left-0 top-[5px] h-[22px] w-5 rounded-[4px] border border-border-strong bg-[#fcfcfb]" />
                <p className="pt-1 text-[15px] text-muted-foreground">{s.dates}</p>
                <div>
                  <h3 className="text-[23px] leading-[1.2] [font-stretch:110%] sm:text-[27px]">{s.title}</h3>
                  <p className="mt-1 text-[16px] font-medium">{s.org}</p>
                  <p className="mt-1.5 max-w-[54ch] text-[16px] text-muted-foreground">{s.line}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
