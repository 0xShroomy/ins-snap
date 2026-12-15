import type {
  OnNameLookupHandler,
  OnRpcRequestHandler,
} from "@metamask/snaps-sdk";

const inkChain = 57073;
const protocol = "Ink Name Service";
const fullName =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)?\.ink$/;

function canonicalName(value: unknown): string | null {
  // Restrict input before case folding so non-ASCII lookalikes cannot become valid names.
  if (
    typeof value !== "string" ||
    value.length > 131 ||
    /[^a-zA-Z0-9.-]/.test(value)
  )
    return null;
  const name = value.toLowerCase();
  return fullName.test(name) ? name : null;
}

function isDestination(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^0x[0-9a-fA-F]{40}$/.test(value) &&
    !/^0x0{40}$/.test(value)
  );
}

async function lookup(path: string) {
  try {
    const response = await fetch("https://inknameservice.xyz/api/ins/" + path, {
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      // Some Snap runtimes expose fetch without the browser's AbortSignal.
      ...(typeof AbortSignal !== "undefined" &&
      typeof AbortSignal.timeout === "function"
        ? { signal: AbortSignal.timeout(6000) }
        : {}),
    });
    if (!response.ok) return null;
    const result = await response.json();
    return result?.chainId === inkChain ? result : null;
  } catch {
    return null;
  }
}

async function resolve(name: string): Promise<string | null> {
  const result = await lookup("resolve?name=" + encodeURIComponent(name));
  if (result?.ready !== true || result.domain?.name !== name) return null;
  const address = result.domain.address;
  return isDestination(address) ? address : null;
}

async function reverse(address: string): Promise<string | null> {
  const target = address.toLowerCase();
  const result = await lookup("reverse?address=" + target);
  if (
    !isDestination(result?.address) ||
    result.address.toLowerCase() !== target
  )
    return null;
  const name = canonicalName(result.name);
  // A primary NFT can point to another wallet. Only show a name that points back.
  if (!name || (await resolve(name))?.toLowerCase() !== target) return null;
  return name;
}

export const onNameLookup: OnNameLookupHandler = async ({
  chainId,
  domain,
  address,
}) => {
  if (chainId !== "eip155:57073") return null;
  if (domain !== undefined) {
    const name = canonicalName(domain);
    if (!name || address !== undefined) return null;
    const destination = await resolve(name);
    return destination
      ? {
          resolvedAddresses: [
            { resolvedAddress: destination, protocol, domainName: name },
          ],
        }
      : null;
  }
  if (!isDestination(address)) return null;
  const name = await reverse(address);
  return name
    ? { resolvedDomains: [{ protocol, resolvedDomain: name }] }
    : null;
};

export const onRpcRequest: OnRpcRequestHandler = async ({ request }) => {
  if (request.method !== "resolve_domain")
    throw new Error("Unsupported INS method");
  const input = request.params;
  if (
    !input ||
    Array.isArray(input) ||
    typeof input.domain !== "string" ||
    typeof input.chainId !== "number"
  ) {
    throw new Error("Provide an Ink chain ID and a .ink name");
  }
  const name = canonicalName(input.domain);
  return input.chainId === inkChain && name ? resolve(name) : null;
};
