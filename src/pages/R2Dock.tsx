import { useEffect } from 'react';
import { ArrowDownToLine } from 'lucide-react';
import { PageHead } from '@/components/PageHead';
import { Download, type System } from '@/components/project/Download';
import { Film, type Scene } from '@/components/project/Film';
import { AllWork, HowItIsBuilt, Learn, NextProject, Out, Results } from '@/components/project/parts';
import { Names } from '@/components/r2dock/Names';
import { Upload } from '@/components/r2dock/Upload';
import { VISUALS, getProject, splitTitle } from '@/lib/projects';

/*
  R2Dock as a product: an upload that is cut off and carries on, the same thing in
  the app itself, what it does with a file name it does not trust, and how to get
  it. The upload keeps the times the app was measured at, and the film is the app.
*/

const p = getProject('r2dock')!;

const SCENES: Scene[] = [
  { seconds: 4.3, name: 'Browse', label: 'Go to browsing: three buckets, and the files in one of them.', picture: '/projects/r2dock/film-1.webp' },
  { seconds: 4.6, name: 'Preview', label: 'Go to the preview of two pictures.', picture: '/projects/r2dock/film-2.webp' },
  { seconds: 8.7, name: 'Upload', label: 'Go to the upload of a 315 MB file.', picture: '/projects/r2dock/film-3.webp' },
  { seconds: 1.5, name: 'Quit', label: 'Go to the moment the app is force quit, at 77 percent.', picture: '/projects/r2dock/film-4.webp' },
  { seconds: 3.75, name: 'Reopen', label: 'Go to the app opened again, with the upload waiting.', picture: '/projects/r2dock/film-5.webp' },
  { seconds: 8.65, name: 'Resume', label: 'Go to the upload carrying on from 64 percent.', picture: '/projects/r2dock/film-6.webp' },
];

const FACTS = [
  ['Your keys', 'They stay in macOS Keychain, Windows Credential Manager or Linux Secret Service. Never in a file or a log.'],
  ['No server between', 'The app talks to Cloudflare directly. There is no sign-up and no telemetry.'],
  ['Moving a file', 'It copies the file, checks the copy, and only then deletes the original.'],
  ['Smaller uploads', 'It can compress audio and video on your computer first, if you turn that on.'],
];

const SYSTEMS: System[] = [
  {
    name: 'macOS', files: [['Apple silicon', 'macOS-Apple-Silicon.dmg'], ['Intel', 'macOS-Intel.dmg']], needs: 'macOS 11 or later.',
    first: 'The first time, open it once and close the warning. Then open System Settings, Privacy & Security, and choose Open Anyway.',
  },
  { name: 'Windows', files: [['Windows', 'Windows-Setup.exe']], needs: 'Windows 10 or 11.', first: 'The first time, click More info on the warning, then Run anyway.' },
  { name: 'Linux', files: [['AppImage', 'Linux.AppImage'], ['.deb', 'Linux.deb']], needs: '64-bit, with WebKitGTK 4.1.', first: 'Make the AppImage executable, or install the .deb.' },
];

const LEARN = [
  { to: p.links.video!, name: 'Watch the video', text: '15 minutes on how an upload survives a crash.', image: '/videos/resumable-uploads-640.webp', w: 640, h: 360 },
  { to: '/books/r2dock', name: 'Read the book', text: '40 chapters on how R2Dock works, and why.', image: '/books/r2dock/cover.webp', w: 640, h: 960 },
];

export default function R2Dock() {
  const { name, about } = splitTitle(p.title);
  // The browser looks for the section before this page has been fetched.
  useEffect(() => { if (window.location.hash === '#download') document.getElementById('download')?.scrollIntoView({ behavior: 'instant' }); }, []);
  const title = 'section-title', section = 'mt-20 sm:mt-28', lede = 'max-w-[56ch] text-[17px] leading-[1.5] text-muted-foreground';
  const heading = 'grid gap-x-[4vw] gap-y-3 wide:grid-cols-2 wide:items-end';

  return (
    <article className="page-gutter mx-auto min-h-[100dvh] max-w-[1600px] pb-24 pt-24 sm:pt-28">
      <PageHead title={`${name} | Work`} path={`/work/${p.id}`} description={p.description} image={VISUALS[p.id].src} />
      <AllWork />

      <header className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-x-[4vw] gap-y-8 wide:grid-cols-[minmax(0,32%)_minmax(0,1fr)] short:grid-cols-1">
        <div>
          <h1 className="display !text-[2.5rem] wide:!text-[clamp(2.5rem,4.6vw,4.75rem)] short:!text-[2.5rem]">{name}</h1>
          <p className="mt-3 text-[19px] font-semibold leading-snug [text-wrap:balance] sm:text-[22px]">{about}</p>
          <p className="mt-4 max-w-[46ch] text-[17px] leading-[1.5] text-muted-foreground">{p.description}</p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <a href="#download" className="btn-solid inline-flex h-11 items-center gap-1.5 rounded-md px-4 text-[15px]">Download <ArrowDownToLine className="h-4 w-4" aria-hidden="true" /></a>
            <Out href={p.links.github!}>Source code</Out>
          </div>
        </div>
        <Upload />
      </header>

      <section className={section}>
        <div className={heading}>
          <h2 className={title}>The same thing in the app</h2>
          <p className={lede}>The upload is force quit at 77%. Opened again, R2Dock keeps the 12 parts that arrived, which is 64%, and sends the rest.</p>
        </div>
        <div className="mt-8">
          <Film src="/projects/r2dock/film.mp4" small="/projects/r2dock/film-small.mp4" poster="/projects/r2dock/film.webp" smallPoster="/projects/r2dock/film-phone.webp" posterAt={0.5} scenes={SCENES} silent room={54} label="A 32-second recording of R2Dock: browsing, previewing, and an upload that is force quit and carried on">
            R2Dock 0.5.3, recorded with sample files and a test server on my computer that lets 35 MB through a second.
          </Film>
        </div>
        <dl className="mt-10 grid gap-x-[3vw] gap-y-6 sm:grid-cols-2 wide:grid-cols-4">
          {FACTS.map(([what, text]) => (
            <div key={what} className="border-t border-border-strong pt-3">
              <dt className="text-[18px] font-semibold">{what}</dt>
              <dd className="mt-1 text-[16px] leading-[1.5] text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={section}>
        <div className={heading}>
          <h2 className={title}>A file name can be a trap</h2>
          <p className={lede}>Whoever puts a file in a bucket chooses its name. When you download a folder, R2Dock checks every name before it saves anything.</p>
        </div>
        <Names />
      </section>

      <section id="download" className={section}>
        <h2 className={title}>Download</h2>
        <p className="mt-3 max-w-[62ch] text-[17px] leading-[1.5] text-muted-foreground">Always the newest version, from GitHub. The builds are not signed yet, so your computer will warn you once.</p>
        <Download name="R2Dock" repo="R2Dock" systems={SYSTEMS} />
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          <div className="flex flex-wrap gap-2.5">
            <Out href={p.links.demo!}>All versions</Out>
            <Out href={`${p.links.github}#2-create-an-r2-api-token`}>Connect your R2 account</Out>
          </div>
          <p className="min-w-0 flex-1 basis-[280px] text-[16px] leading-[1.5] text-muted-foreground">You need an R2 API token from your Cloudflare dashboard. R2Dock is my own project and is not made by Cloudflare.</p>
        </div>
      </section>

      <section className={section}>
        <h2 className={title}>Testing</h2>
        <Results p={p} className="mt-8" />
        <HowItIsBuilt p={p} />
      </section>

      <Learn title="See how the code works" items={LEARN} />
      <NextProject p={p} />
    </article>
  );
}
