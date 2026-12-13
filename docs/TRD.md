# Technical Requirements Document (TRD) - PORTFOLIO-NEXT

## Technical Architecture Overview
This application is constructed as a React application using the Next.js 14 App Router framework. It leverages Server Components (RSC) by default for optimal page indexing and bundle size, combined with hydrated Client Components for interactive UI fragments and an Administrative Control Center.

```mermaid
graph TD
  User((Client Browser)) --> NextJS[Next.js App Router]
  NextJS --> Middleware[Supabase Auth & Role Middleware]
  NextJS --> RSC[React Server Components - Supabase Server Client]
  NextJS --> CC[Client Components - Supabase Browser Client]
  NextJS --> Admin[Admin Control Center - Server Actions]
  NextJS --> API[Next.js API Routes]
  RSC --> Supabase[(Supabase PostgreSQL)]
  CC --> Supabase
  Admin --> Supabase
  API --> Supabase
```

## Technology Stack

| Technology | Role | Version |
|:---|:---|:---|
| **Next.js** | Framework & App Router | `14.2.3` |
| **React** | Render Engine | `^18` |
| **TypeScript** | Type Safety | `^5` |
| **Tailwind CSS** | Styling System | `^3.4.1` |
| **shadcn/ui** | Component Library | New-York Style |
| **Framer Motion** | Micro-Animations | `^12.35.0` |
| **Supabase Client**| Database & Auth Client | `^2.111.0` |
| **Supabase SSR** | Server-Side Auth Cookies | `^0.12.4` |
| **Formspree React**| Contact Form Processing | `^3.0.0` |
| **Zod** | Validation Schemas | `^3.25.67` |

## Infrastructure & Environment Requirements
The project is optimized for deployment on the **Vercel Platform** connected to **Supabase Database**. It requires the following environment variables:

- `NEXT_PUBLIC_SUPABASE_URL`: Root Endpoint of the Supabase project.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Public anonymous API key for client requests.
- `SUPABASE_SERVICE_ROLE_KEY`: (Optional) Service role key for administrative tasks.
- `NEXT_PUBLIC_SITE_URL`: Canonical production origin, used by metadata, sitemap, robots, social images and auth redirects (`src/configs/website`).
- `NEXT_PUBLIC_BASE_URL`: Local/application host (e.g. `http://localhost:3000`).
- `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`: (Optional) Google Search Console verification token.
- `NEXT_PUBLIC_FORMSPREE_FORM_ID`: Formspree form ID for contact submissions.

## Security Controls
- **Authentication:** Managed by Supabase Auth with secure email verification callbacks.
- **Session Strategy:** Persistent cookie-based authentication handled via `@supabase/ssr`.
- **Role-Based Access Control (RBAC):** Access to `/admin/*` is restricted by middleware and Server Actions verifying `profiles.role = 'ADMIN'`. A `before update` trigger on `profiles` blocks role/status changes by non-admins, and the sign-up trigger always assigns `USER` regardless of client metadata.
- **Content Safety:** Article markdown is HTML-escaped before rendering, with only editor-generated inline tags (`u`, `del`, `s`, `strong`, `em`, `br`) allowed. Allowed tags are balanced while tokenizing — stray closing tags are dropped and unclosed tags are auto-closed — so a single block can never leak or break out of its markup. Link/image URLs are restricted to `http(s)`, single-slash root-relative paths, hash and `mailto:` targets; protocol-relative (`//host`), control-character and entity-encoded-quote URLs are rejected.
- **Preview Fetching:** `/api/preview-check` only fetches public `http(s)` hosts on ports 80/443, rejecting loopback, private, link-local, metadata and non-standard-port targets. Redirects are handled manually (max 3 hops) and each hop's host is validated **before** it is requested.
- **Residual Risk (SSRF):** the validation hostname is DNS-resolved, then `fetch` resolves it again, so a fast-TTL DNS-rebinding attacker could race the two lookups. Accepted for this portfolio-scale endpoint; pinning the connection to the validated IP would close it fully.
- **Row Level Security (RLS):** Enabled on all 14 PostgreSQL tables (`profiles`, `site_settings`, `contacts`, `social_links`, `about_cards`, `skill_categories`, `skills`, `experiences`, `projects`, `blog_posts`, `stories`, `comments`, `post_likes`, `comment_reactions`).

- **Batch State Sync:** Dropping items automatically recalculates `sort_order` (1-based index) and calls dedicated Server Actions (`reorderExperiencesAction`, `reorderProjectsAction`, `reorderSkillCategoriesAction`, `reorderSkillsAction`, `reorderAboutCardsAction`, `reorderContactsAction`, `reorderSocialLinksAction`) with granular RBAC validation and automated ISR cache revalidation.

---

## 🔗 Related Specifications & Knowledge Nodes
- Central Hub: [[PORTFOLIO_GRAPH|Knowledge Hub (MOC)]]
- Product Requirements: [[docs/PRD|PRD]]
- Application Flow & Sequence: [[docs/APP_FLOW|App Flow]]
- Database Schema & Tables: [[docs/BACKEND_SCHEMA|Backend Schema]]
- System Patterns: [[memory-bank/systemPatterns|System Patterns]]
- Agent Governance: [[AGENTS|AGENTS.md]]


