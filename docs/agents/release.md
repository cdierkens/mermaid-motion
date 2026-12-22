# Release Contract

- **Release action:** Publish `@dierkens.dev/mermaid-motion` publicly to npm and merge approved changes to `main`.
- **Environments:** npm registry for the `@dierkens.dev/mermaid-motion` package under the `@dierkens.dev` scope; GitHub `main` for repository source, docs, and the committed `dist/` build.
- **Commands:**
  - Repository checks: `pnpm check`
  - Publish after explicit approval: `pnpm publish` (package.json sets `publishConfig.access` to `public`)
  - Verification: `npm view @dierkens.dev/mermaid-motion version` and a clean temporary-project install of the published version
- **Feature flags and rollout:** none.
- **Rollback path:** Revert the bad commit on `main` and publish a patch release. Published npm versions cannot be replaced; deprecate the bad version if needed with `npm deprecate @dierkens.dev/mermaid-motion@<version> "<reason>"`. The `@dierkens.dev` npm scope ownership and publish authentication are currently `Unknown` until the human supplies valid npm access; `npm whoami` currently returns E401.
- **Observability and health signals:** CI `check` status on `main`, npm package page and version lookup, and a clean install smoke test from a temporary directory.
- **Post-release checks and success signals:** `pnpm check` is green on the merged commit, `npm view @dierkens.dev/mermaid-motion version` matches the published version, the temporary install resolves and renders a diagram, and consumer verification targets the published `@dierkens.dev/mermaid-motion@0.1.0` version rather than the old GitHub commit pin.
- **Follow-up window:** immediate post-publish verification plus one business-day health check for install issues.
