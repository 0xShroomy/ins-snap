const assert = require("node:assert/strict");
const {validateFetchedSnap, VirtualFile} = require("@metamask/snaps-utils");
const {readFileSync} = require("node:fs");
const {test} = require("node:test");
const {onNameLookup, onRpcRequest} = require("../dist/bundle.js");
const manifest = require("../snap.manifest.json");

const chainId = "eip155:57073";
const address = "0x0000000000000000000000000000000000000001";

test("MetaMask validates the manifest, bundle checksum, and SVG icon", async () => {
  const {filePath, iconPath} = manifest.source.location.npm;
  await validateFetchedSnap({
    manifest: new VirtualFile({path: "snap.manifest.json", value: "", result: manifest}),
    sourceCode: new VirtualFile({path: filePath, value: readFileSync(filePath)}),
    svgIcon: new VirtualFile({path: iconPath, value: readFileSync(iconPath)}),
    auxiliaryFiles: [],
    localizationFiles: [],
  });
  assert.equal(manifest.version, require("../package.json").version);
});

test("resolves root names and subdomains without sending account data", async (t) => {
  const fetcher = t.mock.method(globalThis, "fetch", async (url) => {
    const input = new URL(url);
    assert.equal(input.origin, "https://inknameservice.xyz");
    assert.deepEqual([...input.searchParams.keys()], ["name"]);
    return Response.json({ready: true, chainId: 57073, domain: {name: input.searchParams.get("name"), address}});
  });
  assert.equal((await onNameLookup({chainId, domain: "Maya.ink"})).resolvedAddresses[0].resolvedAddress, address);
  assert.equal(await onRpcRequest({request: {method: "resolve_domain", params: {chainId: 57073, domain: "ava.studio.ink"}}}), address);
  assert.equal(fetcher.mock.callCount(), 2);
});

test("rejects foreign chains, namespace mismatches, and deeper subdomains without lookup", async (t) => {
  const fetcher = t.mock.method(globalThis, "fetch", async () => { throw new Error("unexpected lookup"); });
  for (const [chain, domain] of [["eip155:1", "maya.ink"], ["eip155:057073", "maya.ink"], [chainId, "maya.abs"], [chainId, "a.b.maya.ink"]])
    assert.equal(await onNameLookup({chainId: chain, domain}), null);
  assert.equal(fetcher.mock.callCount(), 0);
});

test("returns no result for a wrong-chain response, read-only registry preview, or outage", async (t) => {
  const fetcher = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ready: true, chainId: 763373, domain: {name: "maya.ink", address}}));
  assert.equal(await onNameLookup({chainId, domain: "maya.ink"}), null);
  fetcher.mock.mockImplementation(async () =>
    Response.json({ready: false, chainId: 57073, domain: null}));
  assert.equal(await onNameLookup({chainId, domain: "maya.ink"}), null);
  fetcher.mock.mockImplementation(async () => { throw new Error("offline"); });
  assert.equal(await onNameLookup({chainId, domain: "maya.ink"}), null);
});
