import { createHash } from "node:crypto";

// MetaMask hashes files in path order, with a canonical manifest that excludes
// its own digest. This Snap has only a manifest, a JavaScript bundle and an icon.
function canonical(_key, value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, value[key]]),
  );
}

export function snapChecksum(manifest, bundle, icon) {
  const copy = structuredClone(manifest);
  delete copy.source.shasum;
  const { filePath, iconPath } = copy.source.location.npm;
  const files = {
    "snap.manifest.json": JSON.stringify(copy, canonical),
    [filePath]: bundle,
    [iconPath]: icon,
  };
  const hash = createHash("sha256");
  for (const path of Object.keys(files).sort()) {
    hash.update(createHash("sha256").update(files[path]).digest());
  }
  return hash.digest("base64");
}
