import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";

const bundle = "dist/bundle.js";
await build({
  entryPoints: ["src/index.ts"],
  bundle: true,
  format: "cjs",
  platform: "browser",
  target: ["es2022"],
  outfile: bundle,
});
const manifest = JSON.parse(await readFile("snap.manifest.json", "utf8"));
const metadata = JSON.parse(await readFile("package.json", "utf8"));
const location = manifest.source.location.npm;
if (manifest.version !== metadata.version || location.packageName !== metadata.name) {
  throw new Error("Package and Snap manifest metadata must match.");
}
if (location.filePath !== bundle || manifest.repository.url !== metadata.repository.url) {
  throw new Error("Snap source paths must match the package and repository.");
}
manifest.source.shasum = createHash("sha256").update(await readFile(bundle)).digest("base64");
await writeFile("snap.manifest.json", JSON.stringify(manifest, null, 2) + "\n");
