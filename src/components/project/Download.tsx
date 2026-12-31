import { useState } from 'react';
import { ArrowDownToLine } from 'lucide-react';

export interface System { name: string; files: [label: string, ending: string][]; needs: string; first: string }
interface Release { tag_name: string; assets: { name: string; browser_download_url: string }[] }

/*
  The files have the version in their names, so no link can always point at the
  newest one. The button asks GitHub which that is when it is pressed, and
  opens the releases page if GitHub does not answer.
*/
export function Download({ name, repo, systems }: { name: string; repo: string; systems: System[] }) {
  const RELEASES = `https://github.com/VijaysinghPuwar/${repo}/releases/latest`, NEWEST = `https://api.github.com/repos/VijaysinghPuwar/${repo}/releases/latest`;
  const [said, setSaid] = useState('');

  const get = async (e: React.MouseEvent, ending: string) => {
    // A press with a key held opens the releases page in its own tab, as any link does.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setSaid('Asking GitHub for the newest version.');
    try {
      const r = await fetch(NEWEST, { signal: AbortSignal.timeout(5000) });
      if (!r.ok) throw new Error(String(r.status));
      const release = await r.json() as Release, file = release.assets.find(a => a.name.endsWith(ending));
      if (!file) throw new Error('no such file');
      setSaid(`${file.name} is downloading.`);
      window.location.assign(file.browser_download_url);
    } catch {
      setSaid('GitHub did not say which version is newest, so this opens its releases page.');
      window.location.assign(RELEASES);
    }
  };

  return (
    <>
      <div className="mt-8 grid gap-x-[4vw] gap-y-10 wide:grid-cols-3">
        {systems.map(s => (
          <div key={s.name} className="border-t-2 border-foreground pt-4">
            <h3 className="text-[20px] font-semibold">{s.name}</h3>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {s.files.map(([label, ending], i) => (
                <a key={ending} href={RELEASES} onClick={e => void get(e, ending)} aria-label={`Download ${name} for ${s.files.length > 1 ? `${s.name}, ${label}` : s.name}`} className={`${i ? 'btn-outline font-semibold' : 'btn-solid'} inline-flex h-12 items-center gap-2 rounded-md px-5 text-[16px]`}>
                  <ArrowDownToLine className="h-[18px] w-[18px]" aria-hidden="true" /> {s.files.length > 1 ? label : 'Download'}
                </a>
              ))}
            </div>
            <p className="mt-4 text-[16px] font-medium">{s.needs}</p>
            <p className="mt-1 max-w-[52ch] text-[16px] leading-[1.5] text-muted-foreground">{s.first}</p>
          </div>
        ))}
      </div>
      <p role="status" className="mt-6 min-h-[1.5em] text-[16px] [overflow-wrap:anywhere]">{said}</p>
    </>
  );
}
