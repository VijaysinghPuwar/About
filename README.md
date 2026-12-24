# Vijaysingh Puwar — Portfolio

Portfolio of a systems and security engineer. The home page opens with a working
terminal and covers projects, experience, skills and contact. Around it are a web
résumé, a library of technical books with its own reader, and a page for each
video. Reading a book needs a sign-in; everything else is public.

**Live:** https://vijaysinghpuwar.com

---

## Stack

| Layer      | Tech                                                        |
| ---------- | ----------------------------------------------------------- |
| Build      | Vite 5, TypeScript 5.8, SWC                                  |
| UI         | React 18, Tailwind CSS 3, shadcn/ui (Radix), CSS animation   |
| Data/state | Static JSON for content, React Hook Form + Zod               |
| Backend    | Supabase (Postgres, Auth, Edge Functions)                    |
| Auth       | Supabase Auth: Google, or a link by email                    |

## Architecture

The home page is **one scrolling page** (`src/pages/Index.tsx`) with `#home`,
`#projects`, `#experience`, `#skills` and `#contact` sections, and the navigation
follows them as you scroll. The other pages are routes of their own.

Routes in `src/App.tsx`:

| Route                      | Purpose                                    |
| -------------------------- | ------------------------------------------ |
| `/`                        | The home page                              |
| `/resume`                  | The résumé as a page; `/resume.pdf` is the same document |
| `/environment`             | The home page's network diagram, explained |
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
| Anonymous     | The whole public portfolio: hero, skills, **all projects** with their public repository links, experience, the résumé page and PDF, the videos and every book's contents. |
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
  hooks/           useAuth, useTheme, use-mobile, use-toast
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
| `npm run verify`    | Build, then test the build in headless Chrome: the terminal, every page, project, video and chapter, sign-in against a local stand-in, layout at every width, personal data, and what a visit costs the backend. About 20 minutes. Run before every push. Needs Node 22.18+ and Chrome. |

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
