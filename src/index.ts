import type {
  OnNameLookupHandler,
  OnRpcRequestHandler,
} from "@metamask/snaps-sdk";

const inkChain = 57073;
const fullName =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)?\.ink$/;

/**
 * Resolves a public INS record on Ink.
 * @param name - The .ink name or subdomain to resolve.
 * @param chainId - The numeric chain ID requested by the caller.
 * @returns The destination address, or null when the record cannot be verified.
 */
async function resolve(name: string, chainId: number): Promise<string | null> {
  const lower = name.toLowerCase();
  if (!fullName.test(lower) || chainId !== inkChain) return null;
  try {
    const response = await fetch(
      "https://inknameservice.xyz/api/ins/resolve?name=" +
        encodeURIComponent(lower),
    );
    if (!response.ok) return null;
    const result = await response.json();
    if (
      result?.ready !== true ||
      result.chainId !== inkChain ||
      result.domain?.name !== lower
    )
      return null;
    const address = result.domain.address;
    return typeof address === "string" &&
      /^0x[0-9a-f]{40}$/i.test(address) &&
      !/^0x0{40}$/i.test(address)
      ? address
      : null;
  } catch {
    return null;
  }
}

export const onNameLookup: OnNameLookupHandler = async ({
  chainId,
  domain,
}) => {
  if (!domain || chainId !== `eip155:${inkChain}`) return null;
  const address = await resolve(domain, inkChain);
  if (!address) return null;
  return {
    resolvedAddresses: [
      {
        resolvedAddress: address,
        protocol: "Ink Name Service",
        domainName: domain,
      },
    ],
  };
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
  return resolve(input.domain, input.chainId);
};
