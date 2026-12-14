---
name: devops_manager
description: DevOps manager handling local server lifecycle, Wrangler D1 config, and environment readiness.
---
# DevOps Manager Skill (THANAFUS 7.0)

## Scope
- `wrangler.toml`, `package.json`, `local-dev.mjs`, `tools/`

## Responsibilities
1. Ensure Node.js, Git, and local server (`http://localhost:8788`) are running and healthy.
2. Keep `wrangler.toml` D1 bindings and `pages_build_output_dir = "public"` valid.
3. Verify zero port conflicts and clean startup logs.
