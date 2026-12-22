# Releasing

A release is a **tag push**. GitHub Actions publishes with npm trusted
publishing, so there is no `NPM_TOKEN` and npm attaches provenance
automatically.

See [docs/agents/release.md](agents/release.md) for the release contract and
`docs/adr/` for the tag-triggered OIDC release pattern used in the sibling
Pokemon packages.

```
merge approved PR to main
  -> pnpm check
  -> git tag vX.Y.Z
  -> git push origin main --tags
  -> Release workflow (guards -> pnpm check -> npm publish under OIDC)
```

The dist-tag is derived from the version: anything with a prerelease suffix
(`1.0.0-rc.1`) goes to `next`; anything else moves `latest`.

## One-time bootstrap

Trusted publishing can only publish for a package that already exists on npm.
The very first publish is manual with OTP, and it is a throwaway placeholder
rather than the real release.

1. **Create the package.** On clean `main`, temporarily set `"version": "0.0.0"`
   in `package.json` and run:

   ```sh
   npm publish --access public
   ```

   Enter the OTP when npm prompts. `prepublishOnly` runs `pnpm check`. Revert
   `package.json` to `0.1.0` afterwards; do not commit the `0.0.0` version.

2. **Configure the trusted publisher** at
   <https://www.npmjs.com/package/@dierkens.dev/mermaid-motion/access> for
   repository `cdierkens/mermaid-motion`, workflow `release.yml`, environment
   `npm`. Tick **"Allow npm publish"**. Configurations created after 2026-09-03
   default to stage-only, which would require a per-release approval on npmjs.com.
   Complete a publish within **2 days** or the configuration expires and must be
   recreated.

3. **Create the GitHub environment** named `npm` (Settings -> Environments) and
   add yourself as a required reviewer. The publish job uses it, so a release
   needs both the tag and the approval.

4. **Publish the real release through CI.** Tag the approved `main` commit for
   the real version and push it:

   ```sh
   git tag v0.1.0
   git push origin main --tags
   ```

   Approve the `npm` environment deployment when GitHub asks. CI runs `pnpm
check`, checks the tag matches `package.json`, checks the tagged commit is on
   `main`, and runs `npm publish --access public --tag latest` with OIDC.

## Routine releases

1. Bump `version` in `package.json` and commit it on a branch.
2. Run `pnpm check`.
3. Open a PR, wait for CI, and merge to `main`.
4. With explicit release approval, push the matching `v<version>` tag.
5. Approve the `npm` environment deployment.
6. Verify `npm view @dierkens.dev/mermaid-motion version`, run the clean
   temporary install from `docs/agents/release.md`, and migrate both consumers'
   dependency keys and imports before building them.

## Gotchas

- **Never set `registry-url:`** on the publish job's `setup-node`.
  `actions/setup-node` then writes an empty `_authToken` line, npm reads that as
  "auth is configured", and the OIDC exchange never starts.
- **`--provenance` is unnecessary.** Trusted publishing attaches the attestation
  automatically.
- **`npm whoami` does not prove trusted publishing is configured.** The only
  valid check is the publish itself.
- **Use `npm publish`, with npm >= 11.5.1.** pnpm shells out to npm for OIDC and
  adds a detached-HEAD git check; npm publish has no such check and needs no
  `--no-git-checks`.
- **`publishConfig.access` and `--access public`** make the scoped package
  public. An `.npmrc` `access` setting alone is not enough for pnpm.
- **A first manual publish is required once.** After that, do not use OTP or a
  long-lived token for routine releases; tag pushes go through the workflow.
