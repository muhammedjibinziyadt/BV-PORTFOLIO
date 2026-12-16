# BETROVERSE — AGENCY SHOWCASE
## Phase 10: Authentication & Authorization Audit

---

## 1. Authentication Architecture (`src/lib/services/auth.service.ts` & `src/lib/supabase/server.ts`)

- **Provider:** Supabase Auth (`signInWithPassword`, `signOut`, `getUser`) bound to per-request SSR cookies via `@supabase/ssr` + `@tanstack/react-start/server` (`getCookies`, `setCookie`).
- **Server-Side Session Verification:** `getCurrentAdminSession` and `requireAdmin` call `supabase.auth.getUser()` rather than relying on unverified local session payloads, ensuring expired or revoked sessions fail closed.
- **Login Flow (`signInAdmin`):**
  1. Validates email & password (`min(6)`) via `adminSignInSchema`.
  2. Authenticates credentials via Supabase Auth.
  3. Verifies a matching row exists in `public.admin_profiles` (`user_id = user.id`).
  4. **Fail-Closed Non-Admin Guard:** If a valid Supabase Auth user lacks an `admin_profiles` entry, `signInAdmin` immediately executes `supabase.auth.signOut()` and throws `ServiceError('FORBIDDEN')`.

---

## 2. Authorization & Privilege Escalation Prevention

- **Role Model:** `admin` and `super_admin` roles stored in `public.admin_profiles` and verified by `public.is_admin()` (`SECURITY DEFINER`, `SET search_path = public`).
- **Zero Self-Registration / Self-Escalation:**
  - `public.admin_profiles` enables RLS with **only** a `SELECT` policy (`auth.uid() = user_id OR public.is_admin()`).
  - No `INSERT`, `UPDATE`, or `DELETE` RLS policies exist for `anon` or `authenticated` clients; initial admin provisioning must be performed by a database owner in Supabase SQL Editor.
- **Protected Routes & Server Functions:**
  - All `/admin/*` UI loaders check `getCurrentAdminSession(supabase)` and render `<AdminAuthRequiredCard />` (zero admin records returned) when unauthenticated.
  - All `/admin/*` routes emit `<meta name="robots" content="noindex, nofollow" />`.
  - Every `admin*Fn` server function (`admin.functions.ts`) enforces `requireAdmin(supabase)` via its underlying service or directly (`adminPreviewVideoEmbedFn`).
