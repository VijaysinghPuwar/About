import { Link } from 'react-router-dom';
import { PageHead } from '@/components/PageHead';
import { Recording } from '@/components/dc1/Recording';
import { Policy } from '@/components/dc1/Policy';
import { AllWork, HowItIsBuilt, Learn, NextProject, Out, Results } from '@/components/project/parts';
import { VISUALS, getProject, splitTitle } from '@/lib/projects';

/*
  The DC1 lab as a record of its test day: eight failures made on purpose, ping by ping, and
  what each of them changed. Everything shown was printed by the simulator and is in the
  lab's evidence folder.
*/

const p = getProject('enterprise-datacenter-network-lab')!, LAB = p.links.github!, VIDEO = '/videos/data-center-network';
const LEARN = [{ to: VIDEO, name: 'Watch the walkthrough', text: 'The whole network in 16 minutes, layer by layer.', image: `${VIDEO}-640.webp`, w: 640, h: 360 }];

export default function DataCenter() {
  const { name, about } = splitTitle(p.title);
  return (
    <article className="min-h-[100dvh] pb-24 pt-20 wide:pt-[72px] short:pt-[60px]">
      <PageHead title={`${name} | Work`} path={`/work/${p.id}`} description={p.description} image={VISUALS[p.id].src} />
      <header className="page-gutter mx-auto grid max-w-[1600px] gap-x-[4vw] wide:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] wide:items-end">
        <div>
          <AllWork />
          <h1 className="display mt-2 !text-[2.75rem] wide:!text-[clamp(2.5rem,4.4vw,4.5rem)]">{name}</h1>
          <p className="mt-2 text-[19px] font-semibold leading-snug">{about}</p>
        </div>
        <div className="mt-4 wide:mt-0">
          <p className="max-w-[70ch] text-[17px] leading-[1.5] text-muted-foreground [text-wrap:pretty]">{p.description}</p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Link to={`${VIDEO}?t=746`} className="btn-solid inline-flex h-11 items-center rounded-md px-4 text-[15px]">Watch me break it</Link>
            <Out href={LAB}>Get the lab</Out>
          </div>
        </div>
      </header>

      <div className="mx-auto mt-4 max-w-[1720px]"><Recording /></div>

      <div className="page-gutter mx-auto max-w-[1600px]">
        <Policy />

        <section className="mt-20 grid gap-x-[4vw] gap-y-8 sm:mt-28 wide:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div>
            <h2 className="section-title">Open it yourself</h2>
            <ol className="mt-6 space-y-4 text-[17px] leading-[1.5]">
              <li className="border-t border-border-strong pt-3">Install Packet Tracer 9.0 or later. It is free from Cisco Networking Academy.</li>
              <li className="border-t border-border-strong pt-3">Open <a className="link" href={`${LAB}/blob/main/Advanced-DataCenter.pkt`} target="_blank" rel="noopener noreferrer">Advanced-DataCenter.pkt</a> and allow the script it asks about. It turns off two firewall settings that the simulator forgets, and clears two address tables.</li>
              <li className="border-t border-border-strong pt-3">On NOC-PC, start <code className="text-[15px]">ping -n 50 10.10.20.11</code>, then switch off CORE-2.</li>
            </ol>
          </div>
          <figure>
            <img src="/projects/dc1/topology.webp" alt="The Packet Tracer topology: two providers, an edge router, a firewall, two core switches and two racks." width={1568} height={722} loading="lazy" className="w-full rounded-[4px]" />
            <figcaption className="mt-3 text-[15px] text-muted-foreground">The finished lab in Packet Tracer. The racks above show the same 22 devices and 26 cables.</figcaption>
          </figure>
        </section>

        <section className="mt-20 sm:mt-28">
          <h2 className="section-title">Testing</h2>
          <Results p={p} className="mt-8" />
          <HowItIsBuilt p={p} />
        </section>

        <Learn title="Learn how it works" items={LEARN} />
        <NextProject p={p} />
      </div>
    </article>
  );
}
