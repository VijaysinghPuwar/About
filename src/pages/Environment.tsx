import { useEffect } from 'react';
import { PageHead } from '@/components/PageHead';
import { Link, useLocation } from 'react-router-dom';
import { useTheme } from '@/hooks/useTheme';

/*
  The long read behind the hero schematic.

  The diagram on the home page answers "what does this person work on" in one
  screen. This answers "and what do they actually do in it", for the reader who
  has decided to stay. Every line under "work" is something the timeline and
  LinkedIn also say, with the employer named, so nothing is claimed only here.

  Deliberately one column of prose and mono. It is a document, not another
  grid of cards.
*/

interface NodeDoc {
  id: string;
  name: string;
  what: string;
  work: string[];
  /** What an attacker wants from it. */
  risk: string;
}

const NODES: NodeDoc[] = [
  {
    id: 'internet',
    name: 'Internet',
    what: 'Everything outside the network. Nothing from here is trusted by default, including traffic that claims to come from a partner or a managed device.',
    work: [
      'At the MTA I processed access requests for Duo MFA and Zscaler ZPA against policy. ZPA gives a person one application, not a route onto the network.',
    ],
    risk: 'Where an attacker without an account has to start.',
  },
  {
    id: 'firewall',
    name: 'Firewall and edge',
    what: 'Where traffic is allowed in or stopped, and where the network is cut into segments so that a foothold in one does not reach the others.',
    work: [
      'At R. S. Infotech I tuned IDS/IPS and firewall rules to cut false positives.',
      'At the MTA I supported Cisco Catalyst switching, including VLANs and access and trunk ports.',
    ],
    risk: 'A rule that is too broad. It can be used without an exploit.',
  },
  {
    id: 'ad',
    name: 'Active Directory',
    what: 'Accounts, groups, and what each of them can reach. It is in the middle of the drawing because every other part asks it who someone is.',
    work: [
      'At R. S. Infotech I managed Active Directory: Group Policy, privileged group reviews, MFA enrollment, onboarding and offboarding.',
      'At the MTA I processed requests for access to Active Directory groups against policy.',
    ],
    risk: 'Usually the goal. A privileged account here reaches most of what is behind it, which is why containment starts by taking the access away.',
  },
  {
    id: 'endpoints',
    name: 'Endpoints',
    what: 'Laptops, workstations and servers. The largest group of machines on the network, and the least alike.',
    work: [
      'At R. S. Infotech I ran 150+ Windows and Linux servers: patching, OS imaging and build baselines.',
      'At the MTA I installed, cabled and decommissioned servers and thin clients, and built a Python clock-correction service for a Rail Control Center workstation.',
    ],
    risk: 'Often the first machine an intruder controls, because this is where people open attachments.',
  },
  {
    id: 'm365',
    name: 'Microsoft 365',
    what: 'Mail, files and forms, and the identities attached to them.',
    work: [
      'At the MTA I built an IT request intake system with Microsoft Forms, Power Automate and SharePoint, and caught a defect writing incorrect values before release.',
    ],
    risk: 'It can be reached from anywhere with a password, so an account without MFA is the easy way in.',
  },
  {
    id: 'splunk',
    name: 'Splunk',
    what: 'Where the logs go and where the detections run.',
    work: [
      'At R. S. Infotech I investigated incidents by correlating Windows event logs and network traffic, and wrote SPL queries for failed authentication and suspicious activity.',
      'I automated compliance checks, log review and inventory in Python, PowerShell and Bash.',
    ],
    risk: 'An intruder who can will stop or clear the logs, so a gap in them is worth investigating.',
  },
];

const LOOP = [
  { step: '01', name: 'Collect', text: 'Endpoint, network and identity logs are sent to one place. If this was never set up, there is nothing to investigate later.' },
  { step: '02', name: 'Detect', text: 'A search or a rule picks out the events worth a person’s attention. Much of the work is tuning out the ones that are not.' },
  { step: '03', name: 'Ticket', text: 'The finding is recorded in ServiceNow, worked, and closed with the fix written down for the next person.' },
  { step: '04', name: 'Contain', text: 'Access is revoked in Active Directory, the account is reset, and the affected segment is blocked at the firewall.' },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-14 first:mt-0">
      <h2 className="section-title mb-5">{title}</h2>
      {children}
    </section>
  );
}

export default function Environment() {
  const { isPentest } = useTheme();
  const { hash } = useLocation();

  /*
    Land on the node the reader clicked.

    The browser does this itself for a document it has just loaded, which is
    why it looked correct for as long as the schematic navigated here with a
    plain `href` and reloaded the page. Arriving from the same session, the
    hash is only ever a string in the URL: react-router does not scroll for
    it, so every node on the diagram opened the same paragraph at the top.

    `instant`, not `auto`: `auto` defers to CSS, and `scroll-behavior: smooth`
    is set globally, so the arrival became a two-thousand-pixel glide that
    reads as the page running away, and did not happen at all in a tab that
    was not in front. `scroll-mt` on the headings clears the fixed bar.
  */
  useEffect(() => {
    if (!hash) return;
    document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  }, [hash]);

  return (
    <div className="min-h-[100dvh]">
      <PageHead
        title="How an alert is handled"
        path="/environment"
        description="How an alert moves through an enterprise network: the firewall, Active Directory, endpoints, Microsoft 365 and Splunk, and the work Vijaysingh Puwar has done on each."
      />

      <div className="page-gutter container mx-auto max-w-[760px] pb-[clamp(60px,8vw,100px)] pt-[clamp(96px,12vh,132px)]">
        <div className="section-heading">
          <span className="text-primary">~/</span>ENVIRONMENT
        </div>
        <h1 className="section-title mt-3">
          {isPentest ? 'How an intrusion moves' : 'How an alert is handled'}
        </h1>
        <p className="mt-4 max-w-[58ch] text-[15.5px] leading-[1.65] text-muted-foreground">
          The drawing on the home page is the general shape of an enterprise network, not a map of
          any employer’s. This page says what each part is, what I have done on it, and what an
          intruder wants from it.
        </p>

        <Section title="Four steps">
          <ol className="flex flex-col gap-5">
            {LOOP.map(stage => (
              <li key={stage.step} className="flex gap-4">
                <span className="w-6 shrink-0 pt-1 font-mono text-[11px] tracking-[0.1em] text-primary">
                  {stage.step}
                </span>
                <div className="min-w-0">
                  <div className="font-mono text-[13px] uppercase tracking-[0.08em] text-foreground">
                    {stage.name}
                  </div>
                  <p className="mt-1.5 text-[14.5px] leading-[1.6] text-muted-foreground">
                    {stage.text}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Section>

        <Section title="The parts">
          <div className="flex flex-col gap-10">
            {NODES.map(n => (
              /* A small margin only. `scroll-padding-top` on the root already
                 clears the fixed bar; a second 96px here stacked on it, and a
                 link from a node on the home page landed with the end of the
                 previous node filling the top of the screen. */
              <article key={n.id} id={n.id} className="scroll-mt-4">
                <h3 className="font-mono text-[13px] uppercase tracking-[0.1em] text-primary">
                  {n.name}
                </h3>
                <p className="mt-2.5 text-[15px] leading-[1.6] text-foreground">{n.what}</p>

                <ul className="mt-4 flex flex-col gap-2">
                  {n.work.map((w, i) => (
                    <li key={i} className="flex gap-3 text-[14.5px] leading-[1.55] text-muted-foreground">
                      <span
                        className="mt-[3px] shrink-0 font-mono text-[13px] leading-none text-muted-dim"
                        aria-hidden="true"
                      >
                        {i === n.work.length - 1 ? '└─' : '├─'}
                      </span>
                      {/* Ragged right; see the same list in ExperienceTimeline. */}
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>

                <p className="mt-4 border-l-2 border-border-strong pl-4 text-[14px] leading-[1.55] text-muted-dim">
                  <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted-dim">
                    From the other side
                  </span>
                  <br />
                  {n.risk}
                </p>
              </article>
            ))}
          </div>
        </Section>

        <div className="mt-16 border-t border-border pt-6">
          <Link
            to="/"
            className="inline-flex h-11 items-center font-mono text-[13px] text-muted-foreground transition-colors hover:text-primary"
          >
            ← Back home
          </Link>
        </div>
      </div>
    </div>
  );
}
