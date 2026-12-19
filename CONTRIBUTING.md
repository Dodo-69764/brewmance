# Working on Brewmance

## Branches
| Branch | Holds | Gets changes from |
|---|---|---|
| `dev` | Work in progress | Commits, or pull requests from `feat/...` and `fix/...` branches |
| `production` | Versions that have been tested and reviewed | Pull request from `dev` |
| `main` | Final versions: stress tested and approved by the team | Pull request from `production` |

Changes only move `dev` → `production` → `main`. Merge these pull requests with a **merge commit**, not a squash, so the history stays intact. Never force-push a shared branch. If `production` or `main` needs an urgent fix, make it on `dev` and promote it.

## Versions
We use [semantic versioning](https://semver.org): `MAJOR.MINOR.PATCH`.

| Where | Tag | Example |
|---|---|---|
| `dev` milestone | `vX.Y.Z-dev.N` | `v0.1.0-dev.1` |
| `production` | `vX.Y.Z-rc.N` (release candidate) | `v0.1.0-rc.1` |
| `main` | `vX.Y.Z` | `v0.1.0` |

Tags are annotated with a short description. Never move or reuse a tag. Keep the version in `apps/web/package.json` in step.

### Docs version
The docs have their own version, separate from the app's. Update it in the same commit as the change.
- **MINOR** for new features or decisions, **PATCH** for corrections.
- Update the version line under the title of every file in `docs/`, and add an entry to `docs/CHANGELOG.md`.
- Tag it `docs-vX.Y.Z`. Files are edited in place, and git keeps the history.

## Commits
Every commit has a typed summary and a short description of what it adds, changes or fixes:

```
feat(web): add café booking

Lets matched people pick a slot and get a voucher code.
```

Types: `feat` `fix` `docs` `style` `refactor` `perf` `test` `build` `ci` `chore`.
Turn on the local check once per clone: `cp .githooks/commit-msg .git/hooks/`

## Promoting a version
1. Update `CHANGELOG.md` on `dev` and check that CI passes.
2. Open a pull request `dev` → `production`. Test and review it, merge, then tag `vX.Y.Z-rc.N`.
3. Stress test the release candidate. Open a pull request `production` → `main`.
4. After team approval, merge and tag `vX.Y.Z`.
