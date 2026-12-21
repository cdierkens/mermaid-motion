# Release Contract

- **Release action:** Publish `mermaid-motion` to npm and merge approved changes to `main`.
- **Environments:** npm registry for the `mermaid-motion` package; GitHub `main` for repository source, docs, and the committed `dist/` build.
- **Commands:**
  - Repository checks: `pnpm check`
  - Publish after explicit approval: `pnpm publish`
  - Verification: `npm view mermaid-motion version` and a clean temporary-project install of the published version
- **Feature flags and rollout:** none.
- **Rollback path:** Revert the bad commit on `main` and publish a patch release. Published npm versions cannot be replaced; deprecate the bad version if needed. First publish and npm account ownership are currently `Unknown` because npm authentication is not configured in this repo.
- **Observability and health signals:** CI `check` status on `main`, npm package page and version lookup, and a clean install smoke test from a temporary directory.
- **Post-release checks and success signals:** `pnpm check` is green on the merged commit, `npm view mermaid-motion version` matches the published version, the temporary install resolves and renders a diagram, and both consumer builds pass with the published version.
- **Follow-up window:** immediate post-publish verification plus one business-day health check for install issues.
