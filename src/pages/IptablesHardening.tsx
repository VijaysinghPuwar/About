import { PageHead } from '@/components/PageHead';
import { AllWork, HowItIsBuilt, NextProject, Out, Results } from '@/components/project/parts';
import { Firewall } from '@/components/iptables/Firewall';
import { VISUALS, getProject, splitTitle } from '@/lib/projects';

/*
  The iptables lab as something you run: pick one of three attacks (and the NAT test),
  turn the firewall off to watch it land, on to watch the rule stop it. The streams are
  the recorded run from the report slowed down; the numbers are its real counters.
*/

const p = getProject('iptables-hardening')!;
const repo = p.links.github!;

const DEFENCES = [
  ['SSH brute force — the recent module', 'Every new SSH connection from a source IP is counted in a kernel list. Past two in 120 seconds, the rest are dropped. A user coming from another address is never touched.'],
  ['ICMP and SYN floods — the limit module', 'A token bucket lets a steady trickle through — one ping a second, a few SYNs a second — and drops the overflow, so a flood is absorbed by the kernel before it ever reaches the stack.'],
  ['Port 80 to 8080 — DNAT', 'Apache listens on 8080, not 80. A PREROUTING rule rewrites the destination of inbound port 80 to 8080, so a client reaches a service that never listens where it knocked.'],
  ['Applied and checked by scripts', 'Idempotent Bash applies each layer and prints the chain before and after; a verify script reads the kernel counters and returns PASS or FAIL; ShellCheck runs on every push.'],
];

export default function IptablesHardening() {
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
              <Out href={`${repo}/blob/main/report/CYB623_iptables_Report_IEEE.pdf`}>Read the report</Out>
            </div>
          </div>
          <p className="max-w-[46ch] border-t border-border-strong pt-4 text-[15px] leading-[1.55] text-muted-foreground [text-wrap:pretty] wide:mt-1.5">A term project for CYB 623 at Pace University, with Karmanya Tyagi and Aryan Singh. Two VirtualBox VMs on an isolated host-only network; nothing here touches the internet.</p>
        </div>
      </header>

      <div className="mt-10 sm:mt-12">
        <Firewall />
      </div>

      <section className={section}>
        <div className={heading}>
          <h2 className={title}>Three attacks, answered with rules</h2>
          <p className={lede}>The same iptables and Netfilter that is on every Linux box, used for more than ACCEPT and DROP.</p>
        </div>
        <dl className="mt-10 grid gap-x-[3vw] gap-y-6 sm:grid-cols-2">
          {DEFENCES.map(([what, text]) => (
            <div key={what} className="border-t border-border-strong pt-3">
              <dt className="text-[18px] font-semibold">{what}</dt>
              <dd className="mt-1 text-[16px] leading-[1.5] text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={section}>
        <div className={heading}>
          <h2 className={title}>Measured, not asserted</h2>
          <p className={lede}>Every number above is a kernel counter or Hydra's own output, read before and after each attack.</p>
        </div>
        <p className="mt-6 max-w-[80ch] text-[17px] leading-[1.6] text-muted-foreground [text-wrap:pretty]">
          The attacks run from a Kali VM with Hydra and hping3; the defender is Ubuntu 22.04 with OpenSSH and Apache. A Bash script applies one defence at a time and shows the chain before and after; a second reads the packet counters and exits non-zero if any layer was never triggered, so the lab can tell a rule that is present from a rule that actually worked. The walkthrough, the rules reference and the troubleshooting notes reproduce the whole run.
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Out href={`${repo}/blob/main/docs/LAB_GUIDE.md`}>Lab guide</Out>
          <Out href={`${repo}/blob/main/docs/RULES_REFERENCE.md`}>Rules reference</Out>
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
