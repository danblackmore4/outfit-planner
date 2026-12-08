import "server-only";
import { lookup } from "node:dns";
import { Agent, fetch, type Response } from "undici";
import { checkProductUrl, isPublicAddress } from "./address";

// Fetches pages and images from shops on the server, refusing anything that
// resolves to a private address. The check runs when the connection is made,
// so a shop's DNS can't switch to a private address between check and fetch.
const agent = new Agent({
  connect: {
    timeout: 8000,
    lookup(hostname, options, callback) {
      lookup(hostname, { all: true }, (error, addresses) => {
        if (error) return callback(error, "", 4);
        const safe = addresses.filter((a) => isPublicAddress(a.address));
        if (safe.length === 0) return callback(new Error("Refused: private address"), "", 4);
        // Node asks for either every address or just one, depending on its settings.
        if ((options as { all?: boolean }).all) return (callback as unknown as (e: null, a: typeof safe) => void)(null, safe);
        callback(null, safe[0].address, safe[0].family);
      });
    },
  },
});

const HEADERS = {
  "user-agent": "Mozilla/5.0 (compatible; OutfitPlanner/0.1; +https://github.com/danblackmore4/outfit-planner)",
  "accept-language": "en-GB,en;q=0.9",
};

export class FetchProblem extends Error {}

/** GETs a URL, following up to 4 redirects and checking each one. */
export async function safeFetch(input: string, accept: string): Promise<{ response: Response; finalUrl: string }> {
  let current = input;
  for (let hop = 0; hop < 5; hop++) {
    const checked = checkProductUrl(current);
    if ("problem" in checked) throw new FetchProblem(checked.problem);
    let response: Response;
    try {
      response = await fetch(checked.url, {
        dispatcher: agent,
        redirect: "manual",
        headers: { ...HEADERS, accept },
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      throw new FetchProblem("Couldn't reach that shop.");
    }
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      current = new URL(location, checked.url).href;
      continue;
    }
    if (!response.ok) {
      throw new FetchProblem(
        response.status === 403 || response.status === 429
          ? "That shop doesn't let apps read its pages."
          : `The shop answered with an error (${response.status}).`,
      );
    }
    return { response, finalUrl: checked.url.href };
  }
  throw new FetchProblem("That link redirects too many times.");
}

/** Reads a response body, giving up past a size limit so a huge file can't fill the server's memory. */
export async function readLimited(response: Response, maxBytes: number): Promise<Uint8Array> {
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (declared > maxBytes) throw new FetchProblem("That file is too big.");
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new FetchProblem("That file is too big.");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}
