---
name: code_reviewer
description: Code reviewer checking JavaScript syntax, CSS consistency, maintainability, and zero dead/broken references.
---
# Code Reviewer Skill (THANAFUS 7.0)

## Scope
- All JS/MJS files in `public/`, `functions/`, `tools/`, and `local-dev.mjs`

## Responsibilities
1. Run `node --check` on all `.js` / `.mjs` files to catch syntax errors.
2. Verify clean separation between `thanafus-main` and external projects.
3. Check that shared helpers (`T`, `IDC`, `nav.js`) are reused without duplication.
