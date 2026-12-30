import { Link } from 'react-router-dom';
import { PageHead } from '@/components/PageHead';
import { Lab } from '@/components/ospf/Lab';
import { AllWork, HowItIsBuilt, Learn, NextProject, Out, Results } from '@/components/project/parts';
import { VISUALS, getProject, splitTitle } from '@/lib/projects';

/*
  The OSPF lab as something to try: the network itself, five changes that were made to
  it, a packet sent by the routers' own tables, and six faults to find. Everything
  shown is what the routers said, from the lab's evidence folder.
*/

const p = getProject('ospf-multi-area-lab')!;
const LEARN = [{ to: '/videos/ospf-course', name: 'Watch the whole course', text: '46 minutes, from the first Hello packet to troubleshooting.', image: '/videos/ospf-course-640.webp', w: 640, h: 360 }];

export default function OspfLab() {
  const { name, about } = splitTitle(p.title);
  return (
    <article className="min-h-[100dvh] pb-24 pt-20 wide:pt-16 short:pt-[52px]">
      <PageHead title={`${name} | Work`} path={`/work/${p.id}`} description={p.description} image={VISUALS[p.id].src} />
      <Lab>
        <AllWork />
        <h1 className="display mt-3 !text-[2.5rem] wide:!text-[clamp(2.25rem,3.9vw,4.25rem)] short:!text-[2rem]">{name}</h1>
        <p className="mt-3 text-[19px] font-semibold leading-snug [text-wrap:balance] sm:text-[21px]">{about}</p>
        <p className="mt-4 max-w-[46ch] text-[17px] leading-[1.5] text-muted-foreground [text-wrap:pretty]">{p.description}</p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Link to="/videos/ospf-course" className="btn-solid inline-flex h-11 items-center rounded-md px-4 text-[15px]">Watch the course</Link>
          <Out href={p.links.github!}>Get the lab</Out>
        </div>
      </Lab>

      <div className="page-gutter mx-auto max-w-[1600px]">
        <section className="mt-20 grid gap-x-[4vw] gap-y-6 sm:mt-28 wide:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <h2 className="section-title">Open it yourself</h2>
          <ol className="grid gap-x-[3vw] gap-y-6 text-[17px] leading-[1.5] wide:grid-cols-3">
            <li className="border-t border-border-strong pt-3">Install Packet Tracer 9.0 or later. It is free from Cisco Networking Academy.</li>
            <li className="border-t border-border-strong pt-3">Open <a className="link" href={`${p.links.github}/blob/main/OSPF-Multi-Area-Lab.pkt`} target="_blank" rel="noopener noreferrer">OSPF-Multi-Area-Lab.pkt</a>, the finished lab.</li>
            <li className="border-t border-border-strong pt-3">On R6, type <code className="text-[15px]">show ip ospf database</code>. It should list three entries.</li>
          </ol>
        </section>

        <section className="mt-20 sm:mt-28">
          <h2 className="section-title">Testing</h2>
          <Results p={p} className="mt-8" />
          <HowItIsBuilt p={p} />
        </section>

        <Learn title="Learn it from the start" items={LEARN} />
        <NextProject p={p} />
      </div>
    </article>
  );
}
