---
name: security_auditor
description: Security auditor checking XSS escaping, auth validation, cookie/session handling, and secret hygiene in THANAFUS 7.0.
---
# Security Auditor Skill (THANAFUS 7.0)

## Scope
- `functions/lib/auth.js`, `functions/api/[[route]].js`
- `public/*.js` (`T.esc` usage, `innerHTML` sinks)
- `local-dev.mjs`

## Responsibilities
1. Check all dynamic HTML rendering uses `T.esc(...)` / `esc(...)` to prevent XSS.
2. Verify password hashing (`PBKDF2` / `auth.js`) and failed login `401` handling.
3. Ensure no unintended secrets or debug backdoors leak into production `functions/`.
