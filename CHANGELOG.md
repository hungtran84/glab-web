# Changelog
## [0.9.0] - 2027-01-01

### Added
- Cloudflare Workers deployment target via OpenNext (@opennextjs/cloudflare) with wrangler.jsonc and open-next.config.ts for lab2.hungtran.dev.
- GitHub Actions workflow .github/workflows/deploy-cloudflare.yml for full GitOps deployment to Cloudflare Workers while preserving the existing Kubernetes standalone Docker build for lab1.

## [0.8.0] - 2026-12-31

### Added
- Optional Next.js server-side OpenTelemetry tracing via @vercel/otel in src/instrumentation.ts, enabled only when OTEL_EXPORTER_OTLP_ENDPOINT is set.

