# Guardrails

Automated checks that stop careless edits, by any agent or person, from undoing the owner's decisions.

| Rule | Enforced by |
| --- | --- |
| Positioning, no public pricing, featured projects, features not removed | `tests/guardrails.test.ts` |
| Private/draft content absent from public output | `npm run leak-check` (CI, production build) |
| Content schema and disclosure rules | `npm run content:validate` |
| Build Log data: schema, newest first, https only, no private repos or Discord invites | `npm run content:validate`, `tests/build-log.test.ts`, `docs/BUILD_LOG.md` |
| No secrets in tracked files | `npm run guard:secrets` |
| No private repo or client names | `npm run guard:names` (salted hashes in `scripts/private-names.json`) |
| Contact flow and email safety (message and email required, name optional) | `scripts/contact.test.cjs`, `tests/redesign.test.ts` |
| Three identities stay distinct compositions; one contact flow; no raw colours in identity CSS | `tests/redesign.test.ts`, `docs/redesign/spec.md` |
| Identity switcher, default skin, boot script, fonts and tokens | `tests/portfolio.test.ts`, `tests/motion.test.ts`, `docs/DESIGN.md` |
| Alfie: published facts only, no price talk, private leads, no visitor text in logs or analytics | `tests/alfie.test.ts`, `docs/ALFIE.md` |
| Owner review of every change | `.github/CODEOWNERS` plus branch protection |

Run everything locally with `npm run verify`. CI runs the same checks on every PR.

## Branch protection (owner setting)

GitHub, Settings, Branches, add a rule for `main`:
1. Require a pull request before merging.
2. Require review from Code Owners.
3. Require status check `check` to pass.
4. Block force pushes.

The rules in code cannot stop someone with admin rights from bypassing them, so this setting is the real gate.

## Adding a private name to the guard

```bash
npx tsx scripts/guard-private-names.ts --add "name of private project"
```
