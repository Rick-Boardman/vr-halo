// SPDX-License-Identifier: Apache-2.0
import { cp, mkdir, mkdtemp, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

// Use one source for both deliveries. A fresh staging directory prevents
// old files from hiding missing dependencies.
export async function stageHud() {
  const dist = join(root, "dist");
  await mkdir(dist, { recursive: true });
  const stage = await mkdtemp(join(dist, "hud-"));
  const copy = (file, source = file) =>
    cp(join(root, source), join(stage, file), { recursive: true });
  await copy("package.json", "packages/hud/package.json");
  await copy("README.md", "packages/hud/README.md");
  const pkg = JSON.parse(await readFile(join(stage, "package.json"), "utf8"));
  for (const file of pkg.files) if (file !== "src") await copy(file);

  // Keep the compatibility barrel, navigation runtime and scene loop outside.
  const files = [
    ...(await readdir(join(root, "src"))).filter(name => /^hud-.*\.js$/.test(name)),
    "assets", "text-measurement.js", "scalar-math.js", "spatial/scalar-math.js",
    "quality-calibration.js", "navigation/profiles.js", "controls/navigation/profiles.js",
    "webxr-system-keyboard.js", "ui/clipboard.js", "ui/dictation.js",
    "ui/editor/hud-text-editor-display.js", "pointer-coordinates.js",
    "spatial/pointer-coordinates.js", "ui-text-layout.js", "ui/feedback.js",
    "ui/keyboard.js", "world-hover-outline.js", "xr-controllers.js", "ui-overlays.js",
  ];
  for (const file of files) await copy("src/" + file);
  return stage;
}
