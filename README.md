# glab-web

Frontend web application for the **g-lab** Kubernetes lab simulator platform (Next.js App Router + TypeScript + `xterm.js`).

## Routes

| Path | Description |
| --- | --- |
| `/` | Scenario catalog landing page |
| `/terminal` | Interactive `xterm.js` placeholder terminal workspace (ready for `/ws` gateway wiring) |
| `/api/healthz` | Health check endpoint returning `{"status":"ok","service":"glab-web"}` |

## Local Development

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run dev
```

## Container Image

Built with Next.js `output: "standalone"` on `gcr.io/distroless/nodejs22-debian12:nonroot` (UID `65532`, fits GKE Autopilot Pod Security Standards `restricted`).

## CI/CD & Branching Model

- **Branching:** Trunk-based (`main` protected, short-lived `feat/*`, `fix/*`, `chore/*`, squash merge only, Conventional Commits). See [docs/branching.md](docs/branching.md).
- **CI (PR):** Conventional Commit PR title check, ESLint, TypeScript typecheck, unit tests, `next build`, Docker build (no push), Trivy vulnerability scan.
- **CI (main / release tag):** Authenticates to GCP via GitHub OIDC Workload Identity Federation (no JSON keys) and pushes `sha-<short>` + `main` (or `vX.Y.Z`) to Google Artifact Registry.
- **CD (GitOps):** Updates the image tag in `hungtran84/g-lab` (`gitops/apps/dev/glab-web/kustomization.yaml`) when `GLAB_GITOPS_TOKEN` is configured, and Argo CD syncs the deployment to `glab-dev`.
