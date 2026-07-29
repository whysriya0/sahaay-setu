# Architectural and Implementation Decisions

This log records decisions made during the final closure and packaging loop of the Sahaay-Setu project.

---

### 1. Next.js 15 Route Params Typing
- **Decision:** Updated parameter signatures in `/api/cases/[id]/export` and `/api/cases/[id]/review` to `Promise<{ id: string }>`.
- **Reasoning:** Next.js 15 treats dynamic route route parameters as asynchronous promises; direct synchronous access throws compilation type-errors during production builds.

### 2. CORS Access Control Restricting
- **Decision:** Restrained `Access-Control-Allow-Origin` inside `/healthz` to localhost domains and the configured `PUBLIC_BASE_URL` origin.
- **Reasoning:** Maximizes cross-origin request safety during judge deployment audits while enabling seamless local host simulator testing.

### 3. Centralized Offline Status Banner
- **Decision:** Placed the `offline` backend warning banner directly inside `components/Navbar.tsx` rather than duplicating checking logic on individual pages.
- **Reasoning:** Ensures every client view (/live, /asha, /) displays the exact same warning state and video demo fallback when the backend is unreachable.
