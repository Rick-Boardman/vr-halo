# Delivering Halo

Halo is Apache-2.0 software distributed as browser-native ES modules. The package
ships source, bundled fonts and notices, documentation, and examples. Third-party
fonts/data retain the terms in [THIRD_PARTY.md](THIRD_PARTY.md).

Run `npm run build`, `npm run test:browser`, `npm run audit:release`, then
`npm run pack:deliverable`. The delivery contains a versioned tarball and a
manifest with SHA-256, exports, files, and peer requirements under `dist/`.
The same command builds separate tarballs and manifests for Halo Controls
(`src/controls`), Halo Input (`src/controls/input`) and Halo Spatial
(`src/spatial`). Run `npm pack --dry-run` in each package directory to review
its contents. Version every affected package. Changes to keyboard.js or
sticks.js affect both Input and Controls. Controls includes only the input
files it uses, and Input excludes navigation and travel.

The HUD archive uses the manifest in `packages/hud`. The delivery command
stages its modules and licensed fonts from the canonical source tree before
packing. Version the HUD when any of its shipped files change. It shares
Halo's Three.js and Troika peers.

Downloads are attached to GitHub Releases. The package remains `private: true`
to prevent accidental npm-registry publication; this does not restrict the
Apache license or public GitHub downloads. A future registry release is a
separate distribution decision.

Install as described in [docs/quick-start.md](docs/quick-start.md). The application
provides Three.js 0.185.1 and Troika 0.52.4; use a single Three.js instance. Preserve
LICENSE, NOTICE, and bundled-asset licenses when redistributing a delivery.
