# Ink Name Service resolver

Resolve .ink names like studio.ink and one level of subdomains like ava.studio.ink in MetaMask on Ink Mainnet (CAIP-2 `eip155:57073`). The resolver checks the public INS API response against the requested chain and name, rejecting malformed or zero addresses. For reverse lookups it checks the returned primary name against the forward record and only shows it when both agree. A missing record, offline registry or failed request returns no match.

The Snap trusts the INS HTTPS service for public chain data. Always verify the destination before sending funds. Its lookup permission is restricted to Ink Mainnet and the .ink suffix.

The Snap requests name lookup, network access and dapp RPC access. Its optional `resolve_domain` RPC method provides the same lookup to connected dapps. It does not sign, send transactions, manage keys, or persist user data. See [Privacy](PRIVACY.md).

## Build and verify

Use Node.js 24 and npm. In the standalone [source repository](https://github.com/0xShroomy/ins-snap), run `npm ci`, `npm test`, and `npm pack --dry-run`. The build generates the bundle and updates its SHA-256 integrity value in the manifest.

## Submit to MetaMask

MetaMask has [paused new third-party Snap submissions](https://docs.metamask.com/snaps/how-to/get-allowlisted/). The INS resolver needs MetaMask allowlisting before it can be installed in the standard extension.

## Release checklist

1. Confirm the production registry is live on chain 57073. In MetaMask Flask, test one real root, one subdomain and a reverse lookup for an address with a matching primary name.
2. Check that unknown names, another network and a primary name pointing elsewhere produce no match. Review the permission prompts and the privacy notice.
3. Run the tests on the exact Git revision intended for release. Check the package file list and generated manifest checksum before publishing. Retest the published package in Flask before requesting review.

Approval of an earlier Abstract Name Service Snap does not cover this package. The package is `@ink-name-service/resolver-snap` and its Snap ID is `npm:@ink-name-service/resolver-snap`. Publish the tested version to npm under the INS scope, then submit that version for allowlisting when submissions reopen. The INS site can expose its Install button once the package is published and approved.

[Publish a Snap](https://docs.metamask.com/snaps/how-to/publish-a-snap/) · [Get allowlisted](https://docs.metamask.com/snaps/how-to/get-allowlisted/)
