# Branching & Release Model

This repository follows **trunk-based development**, aligned with `hungtran84/g-lab`.

## Branches

- `main`: always deployable, protected branch. Every merge to `main` builds and pushes a container image tagged `sha-<short>` and `main` to Google Artifact Registry.
- Short-lived feature branches:
  - `feat/<topic>` for new features
  - `fix/<topic>` for bug fixes
  - `chore/<topic>` for maintenance, CI, and docs

## Pull Requests

- Squash merge only, linear history enforced, branch deleted automatically on merge.
- PR titles must follow [Conventional Commits](https://www.conventionalcommits.org/) (enforced by CI):
  - `feat: ...`, `fix: ...`, `chore: ...`, `docs: ...`, `ci: ...`, `refactor: ...`
- Required CI checks (`lint-and-test`, `docker`) must pass before merging.

## Releases

- Automated by `release-please` on pushes to `main`.
- Merging a release PR creates a semver tag (`vX.Y.Z`), updates `CHANGELOG.md`, and triggers CI to publish the `vX.Y.Z` container image tag.
