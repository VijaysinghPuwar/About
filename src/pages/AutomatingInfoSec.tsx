import { PageHead } from '@/components/PageHead';
import { AllWork, HowItIsBuilt, NextProject, Out, Results } from '@/components/project/parts';
import { Detect } from '@/components/winseckit/Detect';
import { VISUALS, getProject, splitTitle } from '@/lib/projects';

/*
  WinSecKit as something you run: a six-step intrusion plays on a Windows host; turn
  monitoring off to watch each step slip by, on to watch the module catch it and flag it
  with its MITRE ATT&CK technique. The detections, events and techniques are the module's
  own, read from the repository; the report fills as the breach unfolds.
*/

const p = getProject('automating-infosec')!;
const repo = p.links.github!;

const PIPELINE = [
  ['Detect — read the logs', 'Six detections read the Security, System and PowerShell logs and turn matching events into findings: a count within a time window, a bare presence, or a content pattern. Each finding carries its MITRE ATT&CK technique and a severity.'],
  ['Harden — audit, then fix', 'Six host controls — script-block logging on, SMBv1 off, the firewall on every profile, and more — are audited first. One command previews every change with -WhatIf before it touches the registry or the firewall.'],
  ['Sign — trust the script', 'Authenticode signing and verification, so a script can be checked against the certificate that signed it before anyone runs it.'],
  ['Report — one HTML file', 'Every command emits plain objects, piped into a single self-contained HTML report with no external CSS, fonts or scripts. Log text is HTML-encoded, because an event message can carry an attacker’s own words.'],
];

export default function AutomatingInfoSec() {
  const { name, about } = splitTitle(p.title);
  const title = 'section-title', section = 'mt-20 sm:mt-28', lede = 'max-w-[56ch] text-[17px] leading-[1.5] text-muted-foreground [text-wrap:balance]';
  const heading = 'grid gap-x-[4vw] gap-y-3 wide:grid-cols-2 wide:items-end';

  return (
    <article className="page-gutter mx-auto min-h-[100dvh] max-w-[1600px] pb-24 pt-24 sm:pt-28">
      <PageHead title={`${name} | Work`} path={`/work/${p.id}`} description={p.description} image={VISUALS[p.id].src} />
      <AllWork />

      <header className="mt-4">
        <h1 className="display !text-[2.5rem] wide:!text-[clamp(2.75rem,5vw,4.75rem)] short:!text-[2.5rem]">{name}</h1>
        <div className="mt-5 grid gap-x-[5vw] gap-y-6 wide:grid-cols-[minmax(0,1fr)_minmax(0,21rem)] wide:items-start">
          <div>
            <p className="text-[19px] font-semibold leading-snug [text-wrap:balance] sm:text-[22px]">{about}</p>
            <p className="mt-4 max-w-[52ch] text-[17px] leading-[1.5] text-muted-foreground [text-wrap:pretty]">{p.description}</p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Out href={repo} solid>Source code</Out>
              <Out href={`${repo}/blob/main/docs/test-report.md`}>Test report</Out>
            </div>
          </div>
          <p className="max-w-[46ch] border-t border-border-strong pt-4 text-[15px] leading-[1.55] text-muted-foreground [text-wrap:pretty] wide:mt-1.5">Grown out of four graded Windows security labs — CYB 631 at Pace University. The module, its 103 tests and its CI are mine; the lab reports in the repository are the graded submissions, kept unchanged.</p>
        </div>
      </header>

      <div className="mt-10 sm:mt-12">
        <Detect />
      </div>

      <section className={section}>
        <div className={heading}>
          <h2 className={title}>Two pipelines, one report</h2>
          <p className={lede}>Nine commands that read a Windows host, harden it, and write down what they found — each emitting plain objects you can pipe like any other.</p>
        </div>
        <dl className="mt-10 grid gap-x-[3vw] gap-y-6 sm:grid-cols-2">
          {PIPELINE.map(([what, text]) => (
            <div key={what} className="border-t border-border-strong pt-3">
              <dt className="text-[18px] font-semibold">{what}</dt>
              <dd className="mt-1 text-[16px] leading-[1.5] text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={section}>
        <div className={heading}>
          <h2 className={title}>A green check that means something</h2>
          <p className={lede}>A passing gate proves nothing unless it actually read its inputs.</p>
        </div>
        <p className="mt-6 max-w-[80ch] text-[17px] leading-[1.6] text-muted-foreground [text-wrap:pretty]">
          Three gates in this repository once passed while quietly skipping files: a linter that never entered one folder, a test run that dropped two Windows files and still went green with 63 of 88 tests, and a secret scan that could have been narrowed until it saw nothing. So every gate now also asserts a floor on how many inputs it processed — if coverage collapses, the build fails instead of lying. On top of that, 103 Pester tests run on both Windows PowerShell 5.1 and PowerShell 7, PSScriptAnalyzer runs with no suppressions, and gitleaks reads the full git history on every push.
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Out href={`${repo}/blob/main/docs/engineering-notes.md`}>Engineering notes</Out>
          <Out href={`${repo}/blob/main/src/WinSecKit/Data/detections.psd1`}>The detections, as data</Out>
        </div>
      </section>

      <section className={section}>
        <div className={heading}>
          <h2 className={title}>A leaked key, handled</h2>
          <p className={lede}>An earlier version committed an AES key next to the text it decrypted. Here is how it was cleaned up.</p>
        </div>
        <p className="mt-6 max-w-[80ch] text-[17px] leading-[1.6] text-muted-foreground [text-wrap:pretty]">
          The affected credentials were rotated and treated as permanently disclosed. The files were purged from all of git history with <code className="rounded bg-secondary px-1.5 py-0.5 text-[15px]">git filter-repo</code>, then every remaining object was scanned for the key bytes to confirm they were gone; two figures in a lab report PDF were redacted at the bitmap level. Then three controls were added so it cannot recur: <code className="rounded bg-secondary px-1.5 py-0.5 text-[15px]">.gitignore</code> rules, a filename guard for keys that have no content signature, and gitleaks in both a pre-commit hook and CI.
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Out href={`${repo}/blob/main/SECURITY.md`}>The incident write-up</Out>
        </div>
      </section>

      <section className={section}>
        <h2 className={title}>Testing</h2>
        <Results p={p} className="mt-8" />
        <HowItIsBuilt p={p} />
      </section>

      <NextProject p={p} />
    </article>
  );
}
