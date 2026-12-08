import { BlockList, isIP } from "node:net";

// Addresses a server must never be tricked into visiting: this machine, the
// private network, and cloud metadata services. Blocking them stops someone
// pasting "http://169.254.169.254/" as a product link to probe our servers.
const blocked = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 3],
] as const) {
  blocked.addSubnet(network, prefix, "ipv4");
}
for (const [network, prefix] of [
  ["::", 96], // Includes the old IPv4-compatible form, like ::7f00:1.
  ["::1", 128],
  ["64:ff9b::", 96],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const) {
  blocked.addSubnet(network, prefix, "ipv6");
}

export function isPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) return !blocked.check(address, "ipv4");
  if (version === 6) {
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
    if (mapped) return !blocked.check(mapped[1], "ipv4");
    return !blocked.check(address, "ipv6");
  }
  return false;
}

/** Checks a pasted link before we fetch it. Returns the parsed URL, or a reason it's refused. */
export function checkProductUrl(input: string): { url: URL } | { problem: string } {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return { problem: "That doesn't look like a link." };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return { problem: "Links must start with https://." };
  if (url.username || url.password) return { problem: "Links can't contain a username or password." };
  if (url.port && url.port !== "80" && url.port !== "443") return { problem: "That link uses an unusual port." };
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) ? !isPublicAddress(host) : !host.includes(".") || /\.(local|internal|localhost)$/i.test(host)) {
    return { problem: "That link points to a private address." };
  }
  return { url };
}
