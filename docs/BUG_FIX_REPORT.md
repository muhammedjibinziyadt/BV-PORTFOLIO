# BETROVERSE — AGENCY SHOWCASE
## Phase 10: Bug Fix & Hardening Log

---

| # | Phase Found | Issue Description | Root Cause | Fix Applied | Verification |
|---|---|---|---|---|---|
| 1 | Phase 2 | `vite dev` failed on missing `@rolldown/binding-win32-x64-msvc` | Optional native dependency omitted by npm on Windows under engine mismatch | Installed `@rolldown/binding-win32-x64-msvc@1.5.0` | `vite dev` & `vite build` pass |
| 2 | Phase 5 | `tsc --noEmit` failed on `createServerFn` calls with validated inputs | TanStack Start v1.170 requires `{ data: ... }` wrapper | Updated route loaders in `portfolio/index.tsx`, `portfolio/$slug.tsx`, and `admin/projects/$id.tsx` | `tsc --noEmit` passed (`0` errors) |
| 3 | Phase 6 | Partial updates (`updateProject`, `updateCategory`) reset `status`, `featured`, and `display_order` to defaults | `.partial()` on Zod schemas with `.default(...)` still injects default values for omitted fields | Defined `updateProjectSchema` & `updateCategorySchema` explicitly without `.default(...)` | `test_phase6_workflow.mjs` passed |
| 4 | Phase 8 Audit | Debounced search in `PortfolioPage` could re-apply stale `?q=` after clicking Clear/Reset or Back/Forward | `useEffect` depended on both `debouncedQuery` and `search.q` | Replaced with explicit `useRef` timer cancelled cleanly on Clear, Reset, and URL sync | Verified cleanly in `portfolio/index.tsx` |
| 5 | Phase 8 Audit | TanStack Router logged missing `notFoundComponent` warning on `__root__`; `/admin/login` lacked `<main>` landmark | No root `notFoundComponent`/`errorComponent` configured; outer `<div>` used on login page | Added `RootNotFound` + `RootError` in `__root.tsx` and `<main>` in `admin/login.tsx` | `/nonexistent-route` returns `404`; Chrome audit `mainEl: true` |
| 6 | Phase 8 Audit | Switching between projects in `/admin/projects/$id` could retain prior project's state | `useState` initialized only on mount | Added `useEffect` synced to `[project?.id]` | Verified in `admin/projects/$id.tsx` |
| 7 | Phase 10 | SVG uploads allowed Stored XSS; Zod `.url()` allowed `javascript:`/`data:`; JSON-LD didn't escape `<`; `adminPreviewVideoEmbedFn` lacked `requireAdmin`; service IDs lacked UUID checks | Overly permissive initial MIME list and generic `.url()` validator | Removed SVG uploads (`0007` + `imageStorage.ts`), added `safeHttpUrlSchema`, escaped `<` in JSON-LD, added `requireAdmin` + `uuidSchema` guards | `test_phase10_security.mjs` (`ALL_PHASE10_SECURITY_ASSERTIONS_PASSED`) |
