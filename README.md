# Ink Name Service resolver

Resolve .ink root names and one level of subdomains in MetaMask on Ink Mainnet (CAIP-2 `eip155:57073`). The resolver queries the public INS lookup endpoint and checks the response’s chain and name before returning an address.

The Snap requests name lookup and network access. Its optional `resolve_domain` RPC method provides the same lookup to connected dapps. It does not sign, send transactions, manage keys, or persist user data. See [Privacy](PRIVACY.md).

## Build and verify

Use Node.js 24 and npm. In the standalone [source repository](https://github.com/0xShroomy/ins-snap), run `npm ci`, `npm test`, and `npm pack --dry-run`. The build generates the bundle and updates its SHA-256 integrity value in the manifest.

## Submit to MetaMask

MetaMask has [paused new third-party Snap submissions](https://docs.metamask.com/snaps/how-to/get-allowlisted/). The INS resolver needs MetaMask allowlisting before it can be installed in the standard extension.

After the registry is live, test a registered .ink name on Ink in MetaMask Flask. The package is `@ink-name-service/resolver-snap` and its Snap ID is `npm:@ink-name-service/resolver-snap`. Publish the tested version to npm under the INS scope, then submit that version for allowlisting when submissions reopen. The INS site can expose its Install button once the package is published and approved.

[Publish a Snap](https://docs.metamask.com/snaps/how-to/publish-a-snap/) · [Get allowlisted](https://docs.metamask.com/snaps/how-to/get-allowlisted/)
