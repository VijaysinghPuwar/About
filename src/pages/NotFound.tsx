import { Link } from 'react-router-dom';
import { PageHead } from '@/components/PageHead';

export default function NotFound() {
  return (
    <div className="page-gutter mx-auto flex min-h-[100dvh] max-w-[1600px] flex-col items-start justify-center py-24">
      <PageHead title="Page not found" />
      <h1 className="display">Unplugged.</h1>
      <p className="mt-5 max-w-[44ch] text-[18px] text-muted-foreground">There is no page at this address. It may have moved.</p>
      <div className="mt-7 flex flex-wrap gap-2.5">
        <Link to="/" className="btn-solid inline-flex h-12 items-center rounded-md px-5 text-[16px]">Home</Link>
        <Link to="/work" className="btn-outline inline-flex h-12 items-center rounded-md px-5 text-[16px] font-semibold">All work</Link>
      </div>
    </div>
  );
}
