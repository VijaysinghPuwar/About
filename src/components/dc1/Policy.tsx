import { FLOWS, NAME } from './network';

/* The twelve flows of the last acceptance run, and the firewall's own lines about the four it stops. */

const EVIDENCE = 'https://github.com/VijaysinghPuwar/enterprise-datacenter-network-lab/blob/main/lab-support/evidence/RESULTS.md';
/** The line in FW-1's configuration that stops it. Pings from the internet have none: what is not allowed there is stopped. */
const STOPS: Record<string, string | null> = {
  'D05-web-db': 'INSIDE_IN deny ip any 10.10.40.0',
  'D11-dmz-mgmt': 'DMZ_IN deny ip 172.16.50.0 10.10.0.0',
  'X07-db-no-internet': 'DB_IN deny ip 10.10.40.0 any',
  'D12-inet-pub-icmp': null,
};
const WHY: Record<string, string> = {
  'D05-web-db': 'A web server that has been broken into still cannot reach the data.',
  'D11-dmz-mgmt': 'The public servers cannot reach anything inside.',
  'X07-db-no-internet': 'A database has no reason to go out.',
  'D12-inet-pub-icmp': 'The internet can open the website, and nothing else about it.',
};
const may = FLOWS.filter(f => f.expect === 'permit'), not = FLOWS.filter(f => f.expect === 'deny');

export const Policy = () => (
  <section className="mt-20 sm:mt-28">
    <h2 className="section-title">Who may talk to whom</h2>
    <p className="mt-4 max-w-[62ch] text-[17px] leading-[1.5] text-muted-foreground [text-wrap:pretty]">Eight kinds of traffic have to get through and four must not. Each was tried with eight pings after the finished lab had been saved and opened again. The first ping or two can be lost while a computer looks up an address. <a className="link" href={EVIDENCE} target="_blank" rel="noopener noreferrer">The full record</a></p>
    <div className="mt-8 grid gap-x-[5vw] gap-y-12 wide:grid-cols-2">
      <div>
        <h3 className="text-[20px] font-semibold [font-stretch:108%]">Must work</h3>
        <ul className="mt-3 text-[16px]">
          {may.map(f => (
            <li key={f.id} className="grid min-h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-t border-border-strong py-2">
              <span><b className="font-semibold">{NAME(f.from)}</b> to <b className="font-semibold">{NAME(f.to)}</b></span>
              <span className="tabular-nums text-muted-foreground">{f.got} of 8 answered</span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="text-[20px] font-semibold [font-stretch:108%]">Must be stopped</h3>
        <ul className="mt-3 text-[16px]">
          {not.map(f => (
            <li key={f.id} className="border-t border-border-strong py-3">
              <p className="flex justify-between gap-4"><span className="inline-block first-letter:uppercase"><b className="font-semibold">{NAME(f.from)}</b> to <b className="font-semibold">{NAME(f.to)}</b></span><span className="shrink-0 tabular-nums text-muted-foreground">{f.got} of 8 answered</span></p>
              <p className="mt-1 leading-[1.45] text-muted-foreground">{WHY[f.id]}</p>
              <p className="mt-1.5 text-[15px]">{STOPS[f.id] ? <>Stopped by <code className="[overflow-wrap:anywhere]">{STOPS[f.id]}</code></> : 'Stopped because no line allows it'}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  </section>
);
