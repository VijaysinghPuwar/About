import { PageHead } from '@/components/PageHead';
import { AllWork, HowItIsBuilt, NextProject, Out, Results } from '@/components/project/parts';
import { Survey } from '@/components/dualisp/Survey';
import { VISUALS, getProject, splitTitle } from '@/lib/projects';

/*
  The home network as something you can inspect: five checks play over two routers, a
  dual-homed NAS and two clients. Leave the fix on for the remediated network — one gateway
  per segment, the NAS split — and turn it off for the fault it started from: two routers on
  one subnet, the same gateway IP resolving to two MACs. Every address, count and MAC is the
  assessment's own, read from the repository's README, findings and validation notes.
*/

const p = getProject('dual-isp-subnet-remediation')!;
const repo = p.links.github!;

export default function DualIsp() {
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
              <Out href={`${repo}/blob/main/05_Report/Dual-ISP_Network_Assessment_and_Subnet_Remediation.pdf`}>Full report (PDF)</Out>
            </div>
          </div>
          <p className="max-w-[46ch] border-t border-border-strong pt-4 text-[15px] leading-[1.55] text-muted-foreground [text-wrap:pretty] wide:mt-1.5">An assessment of my own home network, run with permission on authorised equipment. The scans, the packet captures and the before-and-after diagrams are in the repository; the addressing shown is the real network's, with personal detail sanitised.</p>
        </div>
      </header>

      <div className="mt-10 sm:mt-12">
        <Survey />
      </div>

      <section className={section}>
        <div className={heading}>
          <h2 className={title}>Two LANs, one identity</h2>
          <p className={lede}>Everything worked, which is exactly why it was hard to see.</p>
        </div>
        <p className="mt-6 max-w-[80ch] text-[17px] leading-[1.6] text-muted-foreground [text-wrap:pretty]">
          Each LAN worked on its own — internet, DHCP and DNS were fine everywhere — so nothing looked wrong at Layer 3. Both TP-Link routers shipped with <code className="rounded bg-secondary px-1.5 py-0.5 text-[15px]">192.168.0.1/24</code> as their LAN default, and neither was changed when the second ISP line was added. A host moved between routers kept the same gateway IP, so the fault was visible only in the ARP table: ask for the gateway and you get one, but <em>which</em> gateway depends on which router you are plugged into. With the NAS cabled to both and holding an address in the same <code className="rounded bg-secondary px-1.5 py-0.5 text-[15px]">/24</code> on each port, it had two equal routes for one prefix and could answer on the wrong one — which shows up as an intermittent SMB or DSM failure and nothing else.
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Out href={`${repo}/blob/main/docs/root-cause-analysis.md`}>Root-cause analysis</Out>
          <Out href={`${repo}/tree/main/04_Topology_Diagrams`}>Topology diagrams</Out>
        </div>
      </section>

      <section className={section}>
        <div className={heading}>
          <h2 className={title}>Found at Layer 2, fixed at Layer 3</h2>
          <p className={lede}>The proof was one IP answering to two MACs. The fix gave each domain its own prefix.</p>
        </div>
        <p className="mt-6 max-w-[80ch] text-[17px] leading-[1.6] text-muted-foreground [text-wrap:pretty]">
          Four machines on the two LANs were inventoried and compared side by side. No machine saw hosts from both groups, and the one gateway IP resolved to two different vendor MACs — TP-Link <code className="rounded bg-secondary px-1.5 py-0.5 text-[15px]">3C:6A:D2</code> from one side, <code className="rounded bg-secondary px-1.5 py-0.5 text-[15px]">24:2F:D0</code> from the other — two separate broadcast domains wearing one prefix. Router B's LAN moved to <code className="rounded bg-secondary px-1.5 py-0.5 text-[15px]">192.168.20.0/24</code> and the NAS's second port to a static <code className="rounded bg-secondary px-1.5 py-0.5 text-[15px]">192.168.20.2</code> with no gateway. Re-checked live from Domain A, the network passed every test that one side can run: one device owning the gateway over ninety ARP frames, one DHCP offer, zero duplicate-address alerts, the NAS's new address confirmed by its own advertisement, and no route to Domain B. The two checks that need a host on the far side are marked not-yet-tested rather than claimed.
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Out href={`${repo}/blob/main/docs/validation.md`}>Validation, test by test</Out>
          <Out href={`${repo}/blob/main/docs/findings.md`}>Findings and recommendations</Out>
        </div>
      </section>

      <section className={section}>
        <div className={heading}>
          <h2 className={title}>Read-only, and sanitised</h2>
          <p className={lede}>Tools that look and never touch, on a network that is someone's home.</p>
        </div>
        <p className="mt-6 max-w-[80ch] text-[17px] leading-[1.6] text-muted-foreground [text-wrap:pretty]">
          The tooling is all read-only — cross-platform scanners, a baseline collector, a packet summariser over tshark, an Nmap-to-inventory parser and a privacy gate — tested with Pester and pytest in CI. It runs no exploits and changes no configuration. Before anything is published, a check scans the tracked files for MAC addresses, public IPs, SIDs and secrets; hostnames become asset IDs, MACs are cut to the vendor prefix, and raw captures and raw Nmap output are never committed.
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Out href={`${repo}/blob/main/docs/privacy-and-sanitization.md`}>Privacy and sanitisation</Out>
          <Out href={`${repo}/tree/main/tools`}>The tools</Out>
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
