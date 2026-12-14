# THANAFUS — Inter-College Art Festival Management Platform (Phase 01 Demo)

> **Status:** Phase 01 — Complete Interactive Frontend UI/UX Demonstration  
> **Theme Status:** Temporary ("Contemporary Cultural Luxury") — Final branding, colors, and typography will be provided by the project owner in Phase 02.

## Quick Start

```bash
npm install
npm run dev
```

Build & Verification:

```bash
npx tsc --noEmit
npm run lint
npm run build
```

## Implemented Phase 01 Scope

- **Public Festival Website (`/`, plus 25+ public routes):** Cinematic hero, editorial manifesto, animated festival statistics, 8 art category showcases, 50 fictional affiliated colleges directory, interactive 4-day schedule, live podium & leaderboard analytics, gallery with lightbox, news updates, countdown, 16:9 TV Display (`/tv`), and Kiosk Mode (`/kiosk`).
- **6-Role Demo Switcher (`/login` & `/demo`):** Instant switching without credentials between:
  1. Super Admin (`/admin`)
  2. College Leader (`/leader`)
  3. Judge (`/judge` — anonymous code-letter judging)
  4. Media Team (`/media`)
  5. Coordinator & Volunteer (`/coordinator` — Kanban + simulated QR check-in)
  6. Participant (`/participant`)
- **Shared Local State:** Powered by Zustand + `localStorage` (`thanafus-demo-store-v1`) with a **Reset Demo Data** action.

## Future Development Roadmap (Not Implemented Yet)

- **Phase 02:** Final owner-approved theme, visual identity, typography, and branding redesign.
- **Phase 03:** Supabase database design, migrations, authentication, server-enforced RBAC, and storage.
- **Phase 04:** College management, participant registration, approval workflows, and document verification.
- **Phase 05:** Scheduling, judging, scoring, results, real-time leaderboard, and audit history.
- **Phase 06:** Media, coordination, QR attendance, certificates, reports, and integrations.
- **Phase 07:** Security testing, performance testing, deployment, documentation, and production launch.
