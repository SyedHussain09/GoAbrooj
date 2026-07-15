import { isIP } from "node:net";

const blockedHostnames = new Set(["localhost", "localhost.localdomain"]);

function isPrivateIpv4(address: string): boolean {
  const octets = address.split(".").map(Number);
  if (octets.length !== 4 || octets.some((part) => !Number.isInteger(part)))
    return true;
  const [a, b] = octets as [number, number, number, number];
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0) ||
    (a === 192 && b === 0 && octets[2] === 2) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19 || b === 51)) ||
    (a === 203 && b === 0 && octets[2] === 113) ||
    a >= 224
  );
}

function isPrivateIpv6(address: string): boolean {
  const normalized = address.toLowerCase();
  return (
    normalized === "::" ||
    normalized === "::1" ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe8") ||
    normalized.startsWith("fe9") ||
    normalized.startsWith("fea") ||
    normalized.startsWith("feb") ||
    normalized.startsWith("2001:db8") ||
    normalized.startsWith("::ffff:127.") ||
    normalized.startsWith("::ffff:10.") ||
    normalized.startsWith("::ffff:192.168.")
  );
}

export function isPublicNetworkAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) return !isPrivateIpv4(address);
  if (version === 6) return !isPrivateIpv6(address);
  return false;
}

export interface SafeUrlPolicy {
  allowedHosts: ReadonlySet<string>;
  allowHttp?: boolean;
}

export function validateSourceUrl(rawUrl: string, policy: SafeUrlPolicy): URL {
  const url = new URL(rawUrl);
  if (
    url.protocol !== "https:" &&
    !(policy.allowHttp && url.protocol === "http:")
  ) {
    throw new Error("Only approved web protocols are permitted.");
  }
  if (url.username || url.password)
    throw new Error("URL credentials are not permitted.");
  if (url.port && url.port !== "443")
    throw new Error("Non-standard ports are not permitted.");

  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  if (blockedHostnames.has(hostname) || hostname.endsWith(".localhost")) {
    throw new Error("Local hosts are not permitted.");
  }
  if (!policy.allowedHosts.has(hostname))
    throw new Error("Host is not in the approved source registry.");
  if (isIP(hostname) && !isPublicNetworkAddress(hostname)) {
    throw new Error("Private or reserved addresses are not permitted.");
  }
  url.hash = "";
  return url;
}
