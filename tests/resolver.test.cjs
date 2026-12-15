const assert = require("node:assert/strict");
const { validateFetchedSnap, VirtualFile } = require("@metamask/snaps-utils");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const { onNameLookup, onRpcRequest } = require("../dist/bundle.js");
const manifest = require("../snap.manifest.json");

const chainId = "eip155:57073";
const address = "0x0000000000000000000000000000000000000001";

test("MetaMask validates the manifest, bundle checksum, and SVG icon", async () => {
  const { filePath, iconPath } = manifest.source.location.npm;
  await validateFetchedSnap({
    manifest: new VirtualFile({
      path: "snap.manifest.json",
      value: "",
      result: manifest,
    }),
    sourceCode: new VirtualFile({
      path: filePath,
      value: readFileSync(filePath),
    }),
    svgIcon: new VirtualFile({ path: iconPath, value: readFileSync(iconPath) }),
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
    return Response.json({
      ready: true,
      chainId: 57073,
      domain: { name: input.searchParams.get("name"), address },
    });
  });
  assert.equal(
    (await onNameLookup({ chainId, domain: "Maya.ink" })).resolvedAddresses[0]
      .resolvedAddress,
    address,
  );
  assert.equal(
    await onRpcRequest({
      request: {
        method: "resolve_domain",
        params: { chainId: 57073, domain: "ava.studio.ink" },
      },
    }),
    address,
  );
  assert.equal(fetcher.mock.callCount(), 2);
});

test("rejects foreign chains, namespace mismatches, and deeper subdomains without lookup", async (t) => {
  const fetcher = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("unexpected lookup");
  });
  for (const [chain, domain] of [
    ["eip155:1", "maya.ink"],
    ["eip155:057073", "maya.ink"],
    [chainId, "maya.abs"],
    [chainId, "a.b.maya.ink"],
  ])
    assert.equal(await onNameLookup({ chainId: chain, domain }), null);
  assert.equal(fetcher.mock.callCount(), 0);
});

test("returns no result for a wrong-chain response, read-only registry preview, or outage", async (t) => {
  const fetcher = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      ready: true,
      chainId: 763373,
      domain: { name: "maya.ink", address },
    }),
  );
  assert.equal(await onNameLookup({ chainId, domain: "maya.ink" }), null);
  fetcher.mock.mockImplementation(async () =>
    Response.json({ ready: false, chainId: 57073, domain: null }),
  );
  assert.equal(await onNameLookup({ chainId, domain: "maya.ink" }), null);
  fetcher.mock.mockImplementation(async () => {
    throw new Error("offline");
  });
  assert.equal(await onNameLookup({ chainId, domain: "maya.ink" }), null);
});

test("confirms primary names against a forward read for the same destination", async (t) => {
  const calls = [];
  const name = "ava.boi.ink";
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push([url, options.credentials, options.redirect]);
    if (url.includes("/reverse?"))
      return Response.json({ chainId: 57073, address, name });
    return Response.json({
      ready: true,
      chainId: 57073,
      domain: { name, address },
    });
  });
  assert.deepEqual(await onNameLookup({ chainId, address }), {
    resolvedDomains: [{ protocol: "Ink Name Service", resolvedDomain: name }],
  });
  assert.deepEqual(calls, [
    [
      "https://inknameservice.xyz/api/ins/reverse?address=" + address,
      "omit",
      "error",
    ],
    [
      "https://inknameservice.xyz/api/ins/resolve?name=" + name,
      "omit",
      "error",
    ],
  ]);
});

test("declines mismatched reverse names, foreign chains and stale primary records", async (t) => {
  const other = "0x0000000000000000000000000000000000000002";
  const name = "studio.ink";
  let reverse = { chainId: 57073, address, name };
  let destination = other;
  const fetcher = t.mock.method(globalThis, "fetch", async (url) =>
    Response.json(
      url.includes("/reverse?")
        ? reverse
        : {
            chainId: 57073,
            ready: true,
            domain: { name, address: destination },
          },
    ),
  );
  assert.equal(await onNameLookup({ chainId, address }), null);
  assert.equal(fetcher.mock.callCount(), 2);
  destination = address;
  for (const bad of [
    { address: other },
    { chainId: 1 },
    { name: null },
    { name: "fake.eth" },
    { name: "a.b.c.ink" },
  ]) {
    reverse = { chainId: 57073, address, name, ...bad };
    assert.equal(await onNameLookup({ chainId, address }), null);
  }
  assert.equal(fetcher.mock.callCount(), 7);
});

test("rejects malformed, ambiguous or non-ASCII input before network access", async (t) => {
  const fetcher = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("unexpected request");
  });
  for (const input of [
    { domain: "Kite.ink" },
    { domain: "studio.ink\n" },
    { domain: "a..ink" },
    { domain: "-a.ink" },
    { domain: "a".repeat(64) + ".ink" },
    { domain: "studio.ink", address },
    { address: "0x" + "0".repeat(40) },
    { address: "0x00" },
  ]) {
    assert.equal(await onNameLookup({ chainId, ...input }), null);
  }
  await assert.rejects(
    onRpcRequest({ request: { method: "send_transaction" } }),
    /Unsupported/,
  );
  await assert.rejects(
    onRpcRequest({ request: { method: "resolve_domain", params: [] } }),
    /Provide/,
  );
  assert.equal(
    await onRpcRequest({
      request: {
        method: "resolve_domain",
        params: { chainId: 1, domain: "studio.ink" },
      },
    }),
    null,
  );
  assert.equal(fetcher.mock.callCount(), 0);
});

test("refuses a different name, missing address, zero address and HTTP errors", async (t) => {
  const name = "studio.ink";
  const response = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 503 }),
  );
  assert.equal(await onNameLookup({ chainId, domain: name }), null);
  for (const domain of [
    { name: "other.ink", address },
    { name },
    { name, address: "0x" + "0".repeat(40) },
    { name, address: "0xab" },
  ]) {
    response.mock.mockImplementation(async () =>
      Response.json({ chainId: 57073, ready: true, domain }),
    );
    assert.equal(await onNameLookup({ chainId, domain: name }), null);
  }
});
