# Resolver privacy

For a forward lookup, the Snap sends the requested .ink name to `https://inknameservice.xyz/api/ins/resolve`. When MetaMask requests reverse resolution on Ink, the Snap sends the address being looked up to `https://inknameservice.xyz/api/ins/reverse`. It checks any returned primary name with a second forward lookup. The address being checked may be your own. The service and its infrastructure may receive connection metadata such as an IP address.

The Snap stores no lookup history and requests no key access, signing, balances or transaction contents. The service reads public records. See the [Ink Name Service Privacy Policy](https://inknameservice.xyz/legal/privacy) for details and contact options.
