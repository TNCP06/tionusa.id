# Code map

> Last verified against code: 2027-01-01 (default 1200×630 OpenGraph image via `pageMeta()` & `public/og-image.png`; `/stack` doc note corrected)
> Purpose: token-cheap entry point. For each area, read only the files listed.

| Area | Read |
|---|---|
| Root tooling | `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `.env.example` |
| Payload config (SMTP email adapter, prodMigrations) | `apps/web/src/payload.config.ts` |
| DB migrations (prod schema) | `apps/web/src/migrations/*` |
| Collections | `apps/web/src/collections/{Users,Media,PortfolioEntries,Articles,Messages,VisitorLogs}.ts` |
| Globals | `apps/web/src/globals/{Profile,PortfolioCuration}.ts` (PortfolioCuration = AI curator style notes) |
| Access control + agent guardrails | `apps/web/src/access.ts` |
| Slug helper | `apps/web/src/fields/slug.ts` |
| Revalidation hooks | `apps/web/src/hooks/revalidate.ts` (guarded for CLI context) |
| Data layer (Local API + cache tags) | `apps/web/src/lib/payload.ts` |
| Display helpers (period, labels) | `apps/web/src/lib/format.ts` |
| Contact + visitor notify (email + Telegram) | `apps/web/src/lib/notify.ts` |
| Visitor classifier + WIB calendar utils | `apps/web/src/lib/visitor.ts` |
| Visitor daily & multi-day analytics engine | `apps/web/src/lib/visitor-analytics.ts` |
| Admin visitor summary panel (`beforeList` on VisitorLogs) | `apps/web/src/components/admin/VisitorSummaryPanel.tsx` |
| Admin visitor summary API (Payload cookie auth) | `apps/web/src/app/(payload)/api/visitors/summary/route.ts` |
| Homepage (hero + about + stats + works + contact) | `apps/web/src/app/(frontend)/page.tsx` |
| Nav + theme toggle | `apps/web/src/app/(frontend)/components/{SiteNav,ThemeToggle}.tsx` |
| Shared footer | `apps/web/src/app/(frontend)/components/SiteFooter.tsx` |
| Portfolio list + item card (editorial index) | `apps/web/src/app/(frontend)/components/ProjectLedger.tsx` |
| Portfolio archive page ("The Archive") | `apps/web/src/app/(frontend)/portfolio/page.tsx` |
| Portfolio detail | `apps/web/src/app/(frontend)/portfolio/[slug]/page.tsx` |
| Visual gallery page + lightbox grid | `apps/web/src/app/(frontend)/gallery/page.tsx`, `(frontend)/components/GalleryGrid.tsx` |
| Tech Stack (derived from portfolio entries) | `apps/web/src/app/(frontend)/stack/page.tsx`, `apps/web/src/lib/stack.ts` |
| Contact form (client, "Start a Dialogue") | `apps/web/src/app/(frontend)/components/ContactForm.tsx` |
| Contact submit API (rate-limit, honeypot, validation) | `apps/web/src/app/(frontend)/api/contact/route.ts` |
| 404 (page + catch-all trigger) | `apps/web/src/app/(frontend)/not-found.tsx`, `(frontend)/[...notfound]/page.tsx` |
| Design tokens + styles (Atelier Editorial) | `apps/web/src/app/(frontend)/globals.css` |
| Fonts + root metadata | `apps/web/src/app/(frontend)/layout.tsx` |
| SEO — metadata helper + site constants | `apps/web/src/lib/seo.ts` |
| SEO — JSON-LD builders (Person / BlogPosting / BreadcrumbList) | `apps/web/src/lib/schema.ts` |
| SEO | `apps/web/src/app/(frontend)/sitemap.ts`, `apps/web/src/app/robots.ts`, `apps/web/public/icon.svg`, `apps/web/public/favicon.ico` (Google's `/favicon.ico` fallback), `apps/web/public/og-image.png` (default 1200×630 OpenGraph card) |
| SEO — blocking metadata for Googlebot | `apps/web/next.config.ts` (`htmlLimitedBots`; the homepage suspends, so metadata would otherwise stream past `</head>`) |
| Admin panel (route group) | `apps/web/src/app/(payload)/admin/**`, `(payload)/layout.tsx` |
| REST + GraphQL API | `apps/web/src/app/(payload)/api/**` |
| Healthcheck | `apps/web/src/app/(payload)/api/health/route.ts` (static, shadows `/api/[...slug]`) |
| Dev seed | `apps/web/scripts/seed.ts` (run: `pnpm --filter web seed`) |
| One-off maintenance scripts (dry-run by default, `--apply` to write) | `apps/web/scripts/{rename-media,rename-slugs,reprocess-media}.ts` |
| Host middleware (`blog.*` rewrite + visitor detection) | `apps/web/src/middleware.ts` |
| Visitor log endpoint (dedup + persist, internal) | `apps/web/src/app/(frontend)/api/visit/route.ts` |
| Blog (KANAL) layout + nav + theme toggle | `apps/web/src/app/(blog)/layout.tsx`, `(blog)/blog.css`, `(blog)/components/{BlogNav,ThemeToggle}.tsx` |
| Blog hero carousel + article card | `apps/web/src/app/(blog)/components/{Hero,ArticleCard}.tsx` |
| Blog index (with `?q=` search) + article page + 404 | `apps/web/src/app/(blog)/%5Fblog/page.tsx`, `%5Fblog/[slug]/page.tsx`, `(blog)/not-found.tsx` |
| Blog category / tag listings (real paths, not query params) | `apps/web/src/app/(blog)/%5Fblog/kategori/[category]/page.tsx`, `%5Fblog/tag/[slug]/page.tsx`, `(blog)/components/ArticleList.tsx` |
| Blog footer (backlink to tionusa.id) | `apps/web/src/app/(blog)/components/BlogFooter.tsx` |
| Blog SEO (sitemap, RSS, robots) | `apps/web/src/app/(blog)/%5Fblog/sitemap.ts`, `%5Fblog/rss.xml/route.ts`, `%5Fblog/robots.txt/route.ts` |
| Blog data layer (cached Local API queries) | `apps/web/src/lib/blog.ts` |
| Ingest helpers (markdown↔Lexical, reading time, `vertexaisearch` redirect resolver) | `apps/web/src/lib/ingest.ts` |
| Ingest API — articles (create/update draft, publish) — `INGEST_SECRET`-guarded | `apps/web/src/app/(payload)/api/ingest/article/route.ts`, `.../[id]/publish/route.ts`, `.../[id]/unpublish/route.ts` |
| Ingest API — portfolio (POST draft w/ manual-edit protection + `acceptOwnerEdit` override, GET owner's version + feedback for the AI curator, publish/unpublish) | `apps/web/src/app/(payload)/api/ingest/portfolio/route.ts`, `.../[id]/publish/route.ts`, `.../[id]/unpublish/route.ts` |
| Ingest API — visitor stats (read-only, for PAI 👀 menu) | `apps/web/src/app/(payload)/api/ingest/visitors/route.ts` |
| Backup | *(Stage F)* `scripts/backup.sh` |
| CI/CD | *(Stage E)* `.github/workflows/*`, `apps/web/Dockerfile`, `docker-compose.yml` |

Notes:
- UI is **Atelier Editorial** (Modern Editorial Minimalism): Gallery Cream / Obsidian /
  Gold, Playfair Display + Hanken Grotesk + JetBrains Mono (`layout.tsx`), sharp 0px
  corners, 1px hairlines, no shadows. Imagery is **full colour** everywhere except the
  About portrait (`.about-figure`, grayscale → colour on hover). Gallery / Visual Showcase
  order is owner-controlled: `PortfolioEntries.galleryOrder` (1 = first, empty = last)
  then the drag order of the entry's `gallery` field; both pages read
  `galleryImages()` from `lib/format.ts`. Theme defaults to **light**
  (`themeScript` in `layout.tsx`); obsidian dark variant via the `[data-theme="dark"]`
  block. `SiteFooter` is shared across home/portfolio/detail/stack. The Tech Stack
  page (`/stack`) derives tools from `PortfolioEntries.techStack` via `lib/stack.ts`
  (no separate collection; only the editorial `GROUPS` category mapping is static).
- `apps/web` is `"type": "module"` (Payload CLI needs ESM).
- No top-level `app/layout.tsx` on purpose: `(frontend)` and `(payload)` are separate root layouts (Payload requirement). `robots.ts` must live at `app/` root (route-group placement did not register); `sitemap.ts` works inside `(frontend)`.
- `importMap.js` is generated by Payload — do not hand-edit.
- Data reads are wrapped in `unstable_cache` with tags (`profile`, `portfolio-entries`, `portfolio-entry:<slug>`); Payload `afterChange`/`afterDelete` hooks bust them. Revalidation is skipped when Payload runs outside a request (seed/CLI).
- Schema in prod: Payload disables `push` when `NODE_ENV=production`, so the VPS creates tables via **migrations** (`prodMigrations` runs on connect). Dev still uses push. After any schema change (new collection/field): `pnpm --filter web payload migrate:create <name>` and commit the generated files — otherwise new tables won't exist in prod.
- Contact flow: form → `POST /api/contact` (rate-limit + honeypot + length caps) → `messages` create → collection `afterChange` fires `notifyNewMessage` (email + Telegram, fire-and-forget). Telegram uses `TG_BOT_TOKEN` + `CONTACT_TG_CHAT_ID` (owner's **personal** chat, separate from the backup storage channel); email needs the `SMTP_*` block. Missing env = that channel silently skipped.
- Visitor notifications: `VisitorBeacon` pings `POST /api/visit` on page view. Shared `lib/visitor.ts` classifies humans vs bots (`search`/`ai`/`social`/`scanner`/`other`), device (`mobile`/`desktop`/`tablet`), and normalized traffic source, and groups sessions by bot identity or IP subnet (`/24` IPv4, `/64` IPv6). The 1st visit in an hour writes a `visitor-logs` row (`isBot`, `botName`, `device`, `source`, `hits`, `visitedPaths`) and sends a Telegram alert (`notify.ts`); repeat visits within 1 hour throttle-edit the Telegram message and sync `hits` + `visitedPaths` back to the `visitor-logs` row. Owner is excluded automatically: `middleware.ts` and `/api/visit` convert a `payload-token` cookie into a 1-year `tionusa_owner` cookie on `.tionusa.id` (covers `blog.`). Daily & multi-day WIB summaries are served by `lib/visitor-analytics.ts` (auto-classifying pre-migration rows on the fly) via `GET /api/ingest/visitors` (PAI bot + daily digest cron) and `GET /api/visitors/summary` (`/admin` `VisitorSummaryPanel`).
- Blog: `blog.tionusa.id` hits `middleware.ts`, which rewrites to the `(blog)` route group's `_blog/*` segment (folder name `%5Fblog` on disk — Next treats a literal `_` prefix as a private, non-routable folder, so the underscore is URL-encoded to opt back into routing). `SiteNav`'s "Blog" link only renders when `NEXT_PUBLIC_BLOG_URL` is non-empty (empty hides it, e.g. local dev before the subdomain exists). Ingest routes check `Authorization: Bearer <INGEST_SECRET>`; missing/empty secret always rejects (401). The consumer is the PAI pipeline (separate repo); the full contract lives in `../Personal-Assistant-AI/INTEGRATION.md` — update it whenever the ingest routes or the Articles/PortfolioEntries schema change.

- SEO: every public route builds its metadata through `pageMeta()` in `lib/seo.ts`,
  which keeps `alternates.canonical`, OpenGraph, and Twitter in sync — a page that
  sets only `title` would otherwise inherit the root layout's OG block and
  advertise the homepage everywhere. The root layout's title *template* does not
  apply to its own segment, so `(frontend)/page.tsx` carries the full title string
  itself. Live `robots.txt` on both `tionusa.id` and `blog.tionusa.id` serves the
  app routes directly (`Allow: /api/media/`, `Disallow: /admin`, `Disallow: /api/`,
  + `Sitemap:`).
- Portfolio filtering/paging is URL state (`/portfolio?category=…&page=…`), not
  component state, so `ProjectLedger` stays a server component and every filter is
  a crawlable href. The blog does the same with real paths (`/kategori/…`,
  `/tag/…`); tags are free-form text, so `getTagMap()` in `lib/blog.ts` resolves a
  slug back to the stored tag.
- Media: `imageSizes` generates WebP `thumbnail`/`card`/`wide` derivatives and the
  originals are left untouched; `mediaSrcSet()` in `lib/format.ts` emits the
  `srcset` and returns undefined for uploads that predate those sizes. A
  `beforeOperation` hook slugifies incoming filenames. **Existing uploads have no
  derivatives** — they need a re-upload (or a reprocess) before `srcset` does
  anything for them.

Update this table whenever the structure changes.
