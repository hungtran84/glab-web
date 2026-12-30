# Changelog

## [0.2.0](https://github.com/hungtran84/glab-web/compare/glab-web-v0.1.0...glab-web-v0.2.0) (2026-12-30)


### Features

* initial glab-web skeleton, Dockerfile, and CI/CD pipeline ([8136090](https://github.com/hungtran84/glab-web/commit/8136090ac64306c913405ee1b237266ef7b6e141))
* **terminal:** wire lab lifecycle, WebSocket xterm.js, and scenario check ([#12](https://github.com/hungtran84/glab-web/issues/12)) ([7d6e4cc](https://github.com/hungtran84/glab-web/commit/7d6e4ccd0dd9629da09cc4e58886c7d1a0c768d8))


### Bug Fixes

* **docker:** strip unused npm/yarn/corepack from runtime image to clear cross-spawn CVE ([90abb23](https://github.com/hungtran84/glab-web/commit/90abb23efacfd7ea06eb7ce8c4845289cfe09412))
* **docker:** use patched node:22-alpine nonroot runner to clear libssl3 CVE-2026-31789 ([04afe04](https://github.com/hungtran84/glab-web/commit/04afe04ef135789da759065298a137bbc8a4182f))
