import { Suspense, useLayoutEffect, type ReactNode } from "react";
import { HelmetProvider } from "react-helmet-async";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route, useLocation, useNavigationType } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { PaletteHost } from "@/components/PaletteHost";
import { AuthProvider } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { PageError } from "@/components/PageError";
import { page } from "@/lib/load-page";

import Index from "./pages/Index";

/* Only the home page ships in the entry bundle. Every other route, the admin
   console above all, used to be imported eagerly, so a first visit parsed and
   compiled a few hundred kilobytes of code it would never run. On a slow CPU
   that is the difference between the hero arriving and the hero waiting. */
const Work = page(() => import("./pages/Work"));
const Project = page(() => import("./pages/Project"));
const Spoonstill = page(() => import("./pages/Spoonstill"));
const BreachScope = page(() => import("./pages/BreachScope"));
const RecapVerse = page(() => import("./pages/RecapVerse"));
const R2Dock = page(() => import('./pages/R2Dock'));
const TrustKart = page(() => import('./pages/TrustKart'));
const DataCenter = page(() => import("./pages/DataCenter"));
const TocExtractor = page(() => import("./pages/TocExtractor"));
const WebAudioTv = page(() => import("./pages/WebAudioTv"));
const OspfLab = page(() => import('./pages/OspfLab'));
const IptablesHardening = page(() => import('./pages/IptablesHardening'));
const AutomatingInfoSec = page(() => import('./pages/AutomatingInfoSec'));
const DualIsp = page(() => import('./pages/DualIsp'));
const Login = page(() => import("./pages/Login"));
const AuthCallback = page(() => import("./pages/AuthCallback"));
const Blocked = page(() => import("./pages/Blocked"));
const OAuthConsent = page(() => import("./pages/OAuthConsent"));
const Admin = page(() => import("./pages/Admin"));
const Resume = page(() => import("./pages/Resume"));
const Environment = page(() => import("./pages/Environment"));
const NotFound = page(() => import("./pages/NotFound"));

// The book routes are their own chunk: the catalogue, the reader and its
// stylesheet are not something the home page should pay for.
const Books = page(() => import("./pages/Books"));
const BookDetail = page(() => import("./pages/BookDetail"));
const BookReader = page(() => import("./pages/BookReader"));
const Videos = page(() => import("./pages/Videos"));


/*
  A new page opens at its top.

  The router does not do this by itself, and nothing here did it either: follow
  a link from the bottom of one page and the next one mounted at the same
  offset, which usually meant its footer. One page worked around it with a
  `scrollTo(0, 0)` of its own, which the stylesheet's smooth scrolling turned
  into a half-second glide up from the bottom of a page the reader had not seen
  yet.

  Back and forward are left to the browser, which restores where the reader
  was. So is a link that names a section (`/#contact`): the home page holds
  that target under the bar itself. Layout effect, so the first frame of the
  new page is already at the top.
*/
function ScrollReset() {
  const { pathname, hash } = useLocation();
  const type = useNavigationType();
  useLayoutEffect(() => {
    if (type === "POP" || hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    // Keyed to the page changing; `hash` and `type` are read as they are then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
  return null;
}

const Pages = ({ children }: { children: ReactNode }) => <PageError at={useLocation().pathname}>{children}</PageError>;

const App = () => (
  <HelmetProvider>
      <TooltipProvider>
        <AuthProvider>
          <Sonner />
          <div className="min-h-[100dvh]">
            <BrowserRouter>
              <ScrollReset />
              <PaletteHost />
              <Navigation />
              <main className="relative">
                <Pages>
                <Suspense fallback={<div className="min-h-[100dvh]" />}>
                <Routes>
                  <Route path="/" element={<Index />} />
                  <Route path="/work" element={<Work />} />
                  <Route path="/work/spoonstill" element={<Spoonstill />} />
                  <Route path="/work/breachscope" element={<BreachScope />} />
                  <Route path="/work/recap-verse" element={<RecapVerse />} />
                  <Route path="/work/r2dock" element={<R2Dock />} />
                  <Route path="/work/trustkart" element={<TrustKart />} />
                  <Route path="/work/enterprise-datacenter-network-lab" element={<DataCenter />} />
                  <Route path="/work/toc-extractor" element={<TocExtractor />} />
                  <Route path="/work/web-audio-tv" element={<WebAudioTv />} />
                  <Route path="/work/ospf-multi-area-lab" element={<OspfLab />} />
                  <Route path="/work/iptables-hardening" element={<IptablesHardening />} />
                  <Route path="/work/automating-infosec" element={<AutomatingInfoSec />} />
                  <Route path="/work/dual-isp-subnet-remediation" element={<DualIsp />} />
                  <Route path="/work/:id" element={<Project />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/auth/callback" element={<AuthCallback />} />
                  <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
                  <Route path="/blocked" element={<Blocked />} />
                  <Route path="/resume" element={<Resume />} />
                  <Route path="/environment" element={<Environment />} />
                  <Route path="/admin" element={<ProtectedRoute requireAdmin><Admin /></ProtectedRoute>} />
                  {/* The shelf and each book's page are public, so a book can
                      be linked and found. Reading needs an account: that is
                      what lets the reader's place follow them between devices. */}
                  <Route path="/books" element={<Suspense fallback={null}><Books /></Suspense>} />
                  <Route path="/books/:slug" element={<Suspense fallback={null}><BookDetail /></Suspense>} />
                  <Route path="/videos" element={<Suspense fallback={null}><Videos /></Suspense>} />
                  <Route path="/videos/:slug" element={<Suspense fallback={null}><Videos /></Suspense>} />
                  <Route path="/books/:slug/read/:chapterId?" element={<ProtectedRoute><Suspense fallback={null}><BookReader /></Suspense></ProtectedRoute>} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
                </Suspense>
                </Pages>
              </main>
              <Footer />
            </BrowserRouter>
          </div>
        </AuthProvider>
      </TooltipProvider>
  </HelmetProvider>
);

export default App;
