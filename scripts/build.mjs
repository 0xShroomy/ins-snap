import { getSnapChecksum, validateFetchedSnap, VirtualFile } from "@metamask/snaps-utils";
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
const files = {
  manifest: new VirtualFile({ path: "snap.manifest.json", value: "", result: manifest }),
  sourceCode: new VirtualFile({ path: bundle, value: await readFile(bundle) }),
  svgIcon: new VirtualFile({ path: location.iconPath, value: await readFile(location.iconPath) }),
  auxiliaryFiles: [],
  localizationFiles: [],
};
manifest.source.shasum = await getSnapChecksum(files);
await validateFetchedSnap(files);
await writeFile("snap.manifest.json", JSON.stringify(manifest, null, 2) + "\n");
