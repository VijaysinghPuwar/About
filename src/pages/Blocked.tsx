import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHead } from '@/components/PageHead';
import { useAuth } from '@/hooks/useAuth';

export default function Blocked() {
  const { user, profile, loading, signOut } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading) {
      if (!user) navigate('/login');
      else if (profile && profile.status !== 'blocked') navigate('/');
    }
  }, [user, profile, loading, navigate]);

  return (
    <div className="page-gutter flex min-h-[100dvh] items-center justify-center py-24">
      <PageHead title="Access denied" />

      <div className="w-full max-w-md">
        <h1 className="section-title">Access denied</h1>
        <p className="mt-4 text-[17px] text-muted-foreground">This account has been blocked. If that looks like a mistake, contact the administrator.</p>
        <button type="button" onClick={() => signOut()} className="btn-outline mt-7 inline-flex h-12 items-center rounded-md px-5 text-[16px] font-semibold">Sign out</button>
      </div>
    </div>
  );
}
