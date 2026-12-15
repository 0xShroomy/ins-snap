# Ink Name Service · MetaMask review

**Release 0.2.1** · 15 December 2026 · Ink Mainnet (`eip155:57073`)

[Package on npm](https://www.npmjs.com/package/@inknameservice/resolver-snap/v/0.2.1) · [Release source](https://github.com/0xShroomy/ins-snap/tree/9469d4e58e56280b9c5a0a9eaf46882af4ab2546) · [Manifest](snap.manifest.json) · [Permissions and install steps](README.md) · [Privacy](PRIVACY.md)

Use `npm:@inknameservice/resolver-snap` with version `0.2.1`. Standard MetaMask distribution requires [MetaMask allowlisting](https://docs.metamask.com/snaps/how-to/get-allowlisted/). These are the project's own verification results.

## What changed during testing

- The resolver checks the exact calling origin before dispatching any dapp method. Only `https://inknameservice.xyz` may call `resolve_domain`. MetaMask can still perform native name lookups on Ink independently.
- The public forward and reverse endpoints now support requests from the Snap without browser credentials. The Snap relies on INS for the public chain records and checks each returned primary name with a forward lookup.
- In 0.2.0, generic exceptions correctly denied invalid requests but Flask treated them as unhandled errors. Version 0.2.1 uses MetaMask's handled error classes. No permissions were added.

## MetaMask Flask

Tested with [MetaMask Flask 13.61.0-flask.0](https://github.com/MetaMask/metamask-extension/releases/tag/v13.61.0) in Chromium 160.0.8195.19 using a separate profile and an unfunded test wallet. After testing the local archive, we removed every Snap from that profile, requested version `0.2.1` from npm on the INS origin and repeated the checks below. The screenshots show the npm installation. No transaction was signed or broadcast.

| Check | Result |
| --- | --- |
| [Install from npm](review/flask-details.png) | Flask presented the [three expected permissions](review/flask-permissions.png). `wallet_getSnaps` returned only `npm:@inknameservice/resolver-snap`, enabled at version `0.2.1`. |
| [Forward lookup in Send](review/flask-root.png) | On Ink, `0xjacktr.ink` resolved to the full address returned by the live INS record. Flask attributed the result to Ink Name Service. |
| [Reverse lookup in the nickname menu](review/flask-reverse.png) | For that address, Flask suggested `0xjacktr.ink` after the Snap queried both reverse and forward endpoints. The zero-value preview was cancelled. |
| [Subdomain test with a fixture](review/flask-sub.png) | For `ava.studio.ink`, the test browser supplied a controlled API response. Send and the RPC returned the fixture address. No live subdomain was available in the registry snapshot checked at Ink block 63,872,205. |
| [No match in Send](review/flask-unknown.png) | Flask displayed no address for an unregistered name. A missing name, `a.b.c.ink` and a request for Ethereum Mainnet returned `null` via RPC. |
| Origin enforcement | A connected local test site received error 4100. The INS origin could still resolve the live name. |
| Invalid requests | An unsupported method returned −32601 and invalid parameters returned −32602. A subsequent valid request succeeded without a Snap crash. |

Name records can change. To repeat the live checks, compare the wallet result with the [current public record](https://inknameservice.xyz/api/ins/resolve?name=0xjacktr.ink) and confirm that the destination still has a matching primary name. The fixture screenshot only demonstrates how a subdomain response renders.

## Snapper

[Full scan log](review/snapper-0.2.1.log) · [Snapper v0.19.1](https://github.com/sayfer-io/Snapper/tree/66ea3158b89039cfa2453c5021aa965985c9135c)

All 28 detectors ran with **0 findings**, including the origin check connected to a running Snap server. The log omits terminal colors and replaces local paths. An automated scan cannot rule out every security issue.

To reproduce the scan, build the release, then copy `src`, `dist`, `images`, `package.json`, `package-lock.json`, `tsconfig.json`, `snap.config.js` and `snap.manifest.json` into a temporary project. In that copy, run `ln -s dist build`. Snapper checks for a directory named `build` before testing the origin. The link points at the exact release bundle.

The scan used the published `@sayfer_io/snapper@0.19.1` CLI and dependencies from its v0.19.1 source lockfile, installed separately with `npm ci --ignore-scripts`. Make `mm-snap` 6.5.4 and `audit-ci` 7.1.0 available to the scanner and its subprocesses. Run `snapper --path "$project" --verbose` with port 3333 free. Check the log for a successful Snap server connection as well as the final count.

## Reproduce the package

The build used Node.js 24.16.0 and npm 11.13.0. Run the following in a clean checkout of the linked source.

```sh
npm ci
npm test
git diff --exit-code -- snap.manifest.json
npm audit
npm pack
curl --fail --silent --show-error \
  https://registry.npmjs.org/@inknameservice/resolver-snap/-/resolver-snap-0.2.1.tgz \
  --output registry.tgz
cmp inknameservice-resolver-snap-0.2.1.tgz registry.tgz
shasum -a 256 registry.tgz
```

The public npm download, the [GitHub release archive](https://github.com/0xShroomy/ins-snap/releases/tag/v0.2.1) and the clean build matched byte for byte. MetaMask’s `getSnapChecksum` and `validateFetchedSnap` from `@metamask/snaps-utils@12.6.6` independently verified the downloaded files. We also exercised the published Snap with `@metamask/snaps-simulation@1.4.1` for forward, reverse, unknown-name and wrong-chain cases.

All 10 tests passed with strict TypeScript checking. The locked dependency audit reported zero known vulnerabilities. The build pins the transitive `uuid` dependency to 11.1.1 to avoid affected older versions. The published bundle includes only the code needed at runtime and ships with [third-party notices](THIRD_PARTY_NOTICES.md).

| Check | Expected value |
| --- | --- |
| Tarball SHA-256 | `8a8cc692233870cbb433f6f5489d99329b3cfefcece707acafac48a31b18b66e` |
| npm integrity | `sha512-DlwKQ8i6XlzQuosNwKhDWEZSrgu9sCm2c8LGI2AqsiLPBzvWbzZKiiWzAhZo/XfVjQnRhmIQQKUTcuNYr7RzkQ==` |
| Snap manifest checksum | `lwl5uw1fqRz07CCZL+cvx1a76GTPPj1Zd7GCfKYEv1Y=` |
