import {
  InvalidParamsError,
  MethodNotFoundError,
  UnauthorizedError,
} from "@metamask/snaps-sdk";

type LookupRequest = { chainId: string; domain?: string; address?: string };
type LookupResult =
  | {
      resolvedAddresses: {
        resolvedAddress: string;
        protocol: string;
        domainName: string;
      }[];
    }
  | { resolvedDomains: { protocol: string; resolvedDomain: string }[] }
  | null;
type RpcRequest = {
  origin: string;
  request: { method: string; params?: Record<string, unknown> | unknown[] };
};
type RegistryResponse = {
  chainId?: unknown;
  ready?: unknown;
  domain?: { name?: unknown; address?: unknown };
  address?: unknown;
  name?: unknown;
};

const inkChain = 57073;
const protocol = "Ink Name Service";
const fullName =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)?\.ink$/;

/**
 * Validate an ASCII root or one subdomain before lowercasing.
 * @param value - Untrusted name.
 * @returns The normalized name, or null for unsupported input.
 */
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

/**
 * Check for a nonzero Ethereum address.
 * @param value - Candidate address.
 * @returns Whether the destination is usable.
 */
function isDestination(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^0x[0-9a-fA-F]{40}$/.test(value) &&
    !/^0x0{40}$/.test(value)
  );
}

/**
 * Read public registry data without sending browser credentials.
 * @param path - Relative endpoint and encoded query.
 * @returns The Ink response, or null if unavailable or on a different chain.
 */
async function lookup(path: string): Promise<RegistryResponse | null> {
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
    const result: RegistryResponse | null = await response.json();
    return result?.chainId === inkChain ? result : null;
  } catch {
    return null;
  }
}

/**
 * Check that the resolver returned the exact requested name.
 * @param name - Normalized name.
 * @returns Its validated destination, or null.
 */
async function resolve(name: string): Promise<string | null> {
  const result = await lookup("resolve?name=" + encodeURIComponent(name));
  if (result?.ready !== true || result.domain?.name !== name) return null;
  const address = result.domain.address;
  return isDestination(address) ? address : null;
}

/**
 * Confirm that a primary name resolves back to the requested address.
 * @param address - Validated destination.
 * @returns The matching primary name, or null.
 */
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

export const onNameLookup = async ({
  chainId,
  domain,
  address,
}: LookupRequest): Promise<LookupResult> => {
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

export const onRpcRequest = async ({
  origin,
  request,
}: RpcRequest): Promise<string | null> => {
  if (origin !== "https://inknameservice.xyz") {
    throw new UnauthorizedError("Unauthorized INS origin");
  }
  if (request.method !== "resolve_domain")
    throw new MethodNotFoundError("Unsupported INS method");
  const input = request.params;
  if (
    !input ||
    Array.isArray(input) ||
    typeof input.domain !== "string" ||
    typeof input.chainId !== "number"
  ) {
    throw new InvalidParamsError("Provide an Ink chain ID and a .ink name");
  }
  const name = canonicalName(input.domain);
  return input.chainId === inkChain && name ? resolve(name) : null;
};
