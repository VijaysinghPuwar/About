import { useEffect } from 'react';
import { PageHead } from '@/components/PageHead';
import { useLocation } from 'react-router-dom';

/*
  What each part of an enterprise network is, and what I have done on it.
  Every line under "work" is also on LinkedIn, with the employer named.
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
    what: 'Accounts, groups, and what each of them can reach. Every other part asks it who someone is.',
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
  { name: 'Collect', text: 'Endpoint, network and identity logs are sent to one place. If this was never set up, there is nothing to investigate later.' },
  { name: 'Detect', text: 'A search or a rule picks out the events worth a person’s attention. Much of the work is tuning out the ones that are not.' },
  { name: 'Ticket', text: 'The finding is recorded in ServiceNow, worked, and closed with the fix written down for the next person.' },
  { name: 'Contain', text: 'Access is revoked in Active Directory, the account is reset, and the affected segment is blocked at the firewall.' },
];

export default function Environment() {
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
    <div className="page-gutter mx-auto min-h-[100dvh] max-w-[1600px] pb-24 pt-28 sm:pt-36">
      <PageHead
        title="How an alert is handled"
        path="/environment"
        description="How an alert moves through an enterprise network: the firewall, Active Directory, endpoints, Microsoft 365 and Splunk, and the work Vijaysingh Puwar has done on each."
      />
      <h1 className="section-title max-w-[16ch]">How an alert is handled</h1>
      <p className="mt-5 max-w-[58ch] text-[17px] leading-[1.55] text-muted-foreground">
        The general shape of an enterprise network, not a map of any employer’s: what each part is,
        what I have done on it, and what an intruder wants from it.
      </p>

      <ol className="mt-14 grid list-none gap-x-10 gap-y-8 sm:grid-cols-2 wide:grid-cols-4">
        {LOOP.map(stage => (
          <li key={stage.name} className="border-t-2 border-foreground pt-4">
            <h2 className="text-[20px] [font-stretch:110%]">{stage.name}</h2>
            <p className="mt-1.5 text-[16px] text-muted-foreground">{stage.text}</p>
          </li>
        ))}
      </ol>

      <h2 className="section-title mt-24">The parts</h2>
      <div className="mt-8">
        {NODES.map(n => (
          <article key={n.id} id={n.id} className="grid scroll-mt-4 gap-x-[4vw] gap-y-4 border-t border-border-strong py-9 wide:grid-cols-[minmax(0,34%)_minmax(0,1fr)]">
            <h3 className="text-[25px] leading-tight [font-stretch:114%]">{n.name}</h3>
            <div className="max-w-[68ch] text-[16.5px] leading-[1.6]">
              <p className="font-medium">{n.what}</p>
              {n.work.map(w => <p key={w} className="mt-3 text-muted-foreground">{w}</p>)}
              <p className="mt-3 text-muted-foreground"><span className="font-semibold text-foreground">For an attacker:</span> {n.risk}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
