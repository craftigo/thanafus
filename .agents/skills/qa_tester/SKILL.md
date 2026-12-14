---
name: qa_tester
description: End-to-end QA tester verifying all pages, API routes, login flow, scoreboard, and ID card assets on THANAFUS 7.0.
---
# QA Tester Skill (THANAFUS 7.0)

## Scope
- Live HTTP checks against `http://localhost:8788/`
- Static asset verification (`thanafus-logo.png`, `thanafus-banner.jpg`, `app.css`, `nav.js`, `idcard.js`, `vendor/qr.js`)
- Auth flow (`POST /api/login`, `GET /api/me`, `POST /api/logout`)

## Responsibilities
1. Test every HTML route returns HTTP `200` with no broken script/CSS references.
2. Verify valid and invalid login credentials (`admin` / `Muhammed@#111`).
3. Report exact pass/fail counts and any regressions.
