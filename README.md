# Ink Name Service

Resolve `.ink` names in MetaMask on Ink Mainnet (`eip155:57073`). The resolver supports root names such as `studio.ink` and one subdomain level such as `ava.studio.ink`. Reverse lookups only return a primary name if its forward record points to the same address.

| Release | Details |
| --- | --- |
| Version | [0.2.1 on npm](https://www.npmjs.com/package/@inknameservice/resolver-snap/v/0.2.1) |
| Snap ID | `npm:@inknameservice/resolver-snap` |
| Review | [Build, Snapper results and Flask checks](https://github.com/0xShroomy/ins-snap/blob/main/REVIEW.md) |
| Project | [Ink Name Service](https://inknameservice.xyz) · [Privacy](PRIVACY.md) · [Support](https://github.com/0xShroomy/ins-snap/issues) |

Standard MetaMask distribution requires [allowlisting](https://docs.metamask.com/snaps/how-to/get-allowlisted/). Developers can test this version in a separate MetaMask Flask profile. No funded account is needed.

## How lookups work

The Snap reads public records from the INS HTTPS API. It checks the chain ID and returned name and rejects malformed or zero addresses. Unknown names, invalid responses and network failures return no match. The resolver trusts INS for the underlying chain data. Always check the full destination before sending funds.

| Permission | Purpose |
| --- | --- |
| `endowment:name-lookup` | Handle native forward and reverse resolution on Ink Mainnet, restricted to the `ink` suffix for names. |
| `endowment:network-access` | Query the public [resolver](https://inknameservice.xyz/api/ins/resolve?name=0xjacktr.ink) and its reverse endpoint without credentials. |
| `endowment:rpc` | Allow the exact origin `https://inknameservice.xyz` to call the read-only `resolve_domain` method. Other origins and methods are rejected. |

The RPC restriction does not limit MetaMask's native lookup feature. The Snap requests no keys, signing, account management or transaction permissions. It keeps no lookup history. Read the [privacy notice](PRIVACY.md) for what leaves the wallet.

## Build and test

Use Node.js 24 and npm in a clean checkout.

```sh
npm ci
npm test
git diff --exit-code -- snap.manifest.json
npm audit
npm pack --dry-run
```

The build produces `dist/bundle.js` and writes the manifest checksum. The package contains only the bundle, icon, manifest, package metadata, README, privacy notice, license and third-party notices. The bundle includes MetaMask’s error classes. No other packages need to be installed at runtime.

## Test in MetaMask Flask

1. Open a separate browser profile with Flask and select Ink Mainnet (chain ID 57073).
2. On the [INS site](https://inknameservice.xyz), request the exact version from the browser console using the snippet below. Review the three permissions before installing.
3. In Send, choose ETH on Ink and enter a registered name. Compare the full result with the public record. Stop at the recipient screen. No signature or transaction is needed.

```js
await window.ethereum.request({
  method: "wallet_requestSnaps",
  params: { "npm:@inknameservice/resolver-snap": { version: "0.2.1" } }
});
```

The optional RPC accepts a full name and numeric chain ID on the INS origin.

```js
await window.ethereum.request({
  method: "wallet_invokeSnap",
  params: {
    snapId: "npm:@inknameservice/resolver-snap",
    request: {
      method: "resolve_domain",
      params: { domain: "0xjacktr.ink", chainId: 57073 }
    }
  }
});
```
