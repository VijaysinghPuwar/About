# Vijaysingh Puwar — Portfolio

Portfolio of a systems and security engineer. The home page is a 3D model of a
data center network I built in a lab: unplug a cable or turn a switch off and the
traffic finds another way, with the result my own lab test recorded. Around it are
a page for each project, a web résumé, a library of technical books with its own
reader, and a page for each video. Reading a book needs a sign-in; everything else
is public.

**Live:** https://vijaysinghpuwar.com

---

## Stack

| Layer      | Tech                                                        |
| ---------- | ----------------------------------------------------------- |
| Build      | Vite 5, TypeScript 5.8, SWC                                  |
| UI         | React 18, Tailwind CSS 3, shadcn/ui (Radix), CSS animation   |
| 3D         | three.js on its own, models and baked light from Blender     |
| Data/state | Static JSON for content, React Hook Form + Zod               |
| Backend    | Supabase (Postgres, Auth, Edge Functions)                    |
| Auth       | Supabase Auth: Google, or a link by email                    |

## Architecture

The home page is **one scrolling page** (`src/pages/Index.tsx`) with `#home`,
`#projects`, `#experience` and `#contact` sections over one drawing of the room.
The other pages are routes of their own.

`src/lab/` is that drawing. `network.ts` is the lab as a graph: the devices, the
cables, where each stream of traffic goes, and the five failures that were tested,
with their recorded results. It has no drawing in it, so the tests can hold it to
the lab's own notes. `scene.ts` is the three.js side, loaded after the page has
painted. A browser without WebGL gets still pictures and the same words.

Routes in `src/App.tsx`:

| Route                      | Purpose                                    |
| -------------------------- | ------------------------------------------ |
| `/`                        | The home page                              |
| `/work`, `/work/:id`       | Every project, and a page for each         |
| `/resume`                  | The résumé as a page; `/resume.pdf` is the same document |
| `/environment`             | How an alert is handled, and what each part of a network does |
| `/books`, `/books/:slug`   | The library, and each book's contents      |
| `/books/:slug/read/:chapterId?` | The reader (sign-in required)         |
| `/videos`, `/videos/:slug` | The videos, one page each                  |
| `/login`                   | Sign-in: Google, or a link by email        |
| `/auth/callback`           | OAuth redirect handler                     |
| `/.lovable/oauth/consent`  | OAuth consent screen                       |
| `/blocked`                 | Account denied                             |
| `/admin`                   | Admin console (admin role required)        |

### Access model

There is no approval queue — a visitor who signs in successfully gets normal
authenticated access immediately.

| Tier          | Sees                                                                   |
| ------------- | ---------------------------------------------------------------------- |
| Anonymous     | The whole public portfolio: **all projects** with their public repository links, experience, the résumé page and PDF, the videos and every book's contents. |
| Authenticated | The above plus the book reader, which keeps the reader's place. |
| Administrator | The above plus `/admin`. Admin comes from a row in `user_roles`, never from signing in. |

Contact is by LinkedIn, for everybody. The site holds no email address and no
phone number, signed in or not, and `npm run verify` fails if one reaches the
build. There is no contact form on the home page, on purpose.

The sign-in on the reader is not access control for the text: chapters are
static files and can be fetched directly.

### Layout

```
src/
  components/      Site components + shadcn/ui primitives in ui/
  pages/           Route components
  hooks/           useAuth, usePauseOffscreen, use-mobile, use-toast
  lab/             The 3D room on the home page, and the network it shows
  lib/             Utilities, auth redirect, MCP tool definitions
  data/            The site's content: projects.json, books.json, videos.ts
  integrations/    Supabase and Lovable clients
scripts/
  verify/          The test suites behind `npm run verify`
  resume/, og/     Sources of resume.pdf and og.png
supabase/
  functions/       Edge functions (see below)
```

### Edge functions

| Function             | Role                                          |
| -------------------- | --------------------------------------------- |
| `send-contact-email` | Contact delivery (no homepage form currently calls it) |
| `auth-email-hook`    | Custom auth email templating                  |
| `log-auth-event`     | Audit logging for auth events                 |
| `mcp`                | MCP server exposing portfolio data as tools   |

Projects come from `src/data/projects.json` and nowhere else. The `projects`
table still exists and the `mcp` function reads it, but the website does not.

A signed-out visitor makes no request to the backend and does not download the
Supabase client: `useAuth` loads it only on the sign-in routes or when the
browser already holds a session. `npm run verify` fails if that stops being
true.

## Local development

Requires Node.js 22.18 or newer, which `npm run verify` needs; the site itself
builds on 18 and up. Install it with [nvm](https://github.com/nvm-sh/nvm).

```sh
git clone https://github.com/VijaysinghPuwar/About.git
cd About
npm install
cp .env.example .env      # only to point it at a different backend
npm run dev               # http://localhost:8080
```

### Environment

Both are optional. Without them the client uses the live project's URL and
publishable key, which are safe to ship: access is decided by row-level security.

| Variable                         | Description                          |
| -------------------------------- | ------------------------------------ |
| `VITE_SUPABASE_URL`              | Supabase project URL                 |
| `VITE_SUPABASE_PUBLISHABLE_KEY`  | Supabase anon/publishable key        |

`.env` is gitignored — never commit real credentials. Only `VITE_`-prefixed
variables reach the browser, so keep service-role keys out of this file entirely.

> **Vite inlines these at build time.** A wrong `VITE_SUPABASE_URL` is baked
> into the bundle and cannot be corrected at runtime — this is how production
> once shipped pointing at a retired Supabase project. `src/integrations/supabase/client.ts`
> now throws when it loads (on the sign-in routes, or for a returning session)
> if the configured URL matches a retired project ref, so a bad value fails
> loudly instead of silently reaching a dead backend.
> The active project is `xyhyqukvfcshqwengxth`.

### Scripts

| Command             | Description                            |
| ------------------- | -------------------------------------- |
| `npm run dev`       | Dev server on port 8080                |
| `npm run build`     | Production build to `dist/`            |
| `npm run build:dev` | Development-mode build                 |
| `npm run preview`   | Serve the built `dist/` locally        |
| `npm run lint`      | ESLint over the repo                   |
| `npm run verify`    | Build, then test the build in headless Chrome: the 3D room and its failures, every page, project, video and chapter, sign-in against a local stand-in, layout at every width, personal data, and what a visit costs the backend. About 20 minutes. Run before every push. Needs Node 22.18+ and Chrome. |

## Deployment

The site builds to static assets in `dist/`. Because routing is client-side,
the host must rewrite unknown paths to `/index.html` or deep links will 404.

Hosted by [Lovable](https://lovable.dev/projects/333daae3-0cbf-4e76-9385-c2fc173762cc),
which picks up `main` on its own but does not publish it: after a merge, press
Publish → Publish changes in the project. The site is updated within a minute. The
custom domain is configured under Project → Settings → Domains.

## Security

`SECURITY_AUDIT.md` records a review of authentication, access control, and data
handling. Admin routes are guarded by `ProtectedRoute` with a role check against
`user_roles`, a database trigger prevents a user from changing their own
`status`, and the page a visitor returns to after signing in is checked to be on
this site (`src/lib/auth-redirect.ts`).
