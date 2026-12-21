// Minimal client for datawebot's MCP server over plain HTTP. The key comes from DATAWEBOT_API_KEY and is never logged.
const ENDPOINT = process.env.DATAWEBOT_ENDPOINT ?? "https://mcp.datawebot.com/mcp";
let id = 0;

async function rpc(method, params) {
  const key = process.env.DATAWEBOT_API_KEY;
  if (!key) throw new Error("DATAWEBOT_API_KEY is not set");
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new Error(`datawebot HTTP ${res.status}`);
  const text = await res.text();
  const msg = text.trimStart().startsWith("{")
    ? JSON.parse(text)
    : text.split("\n").filter((l) => l.startsWith("data:")).map((l) => JSON.parse(l.slice(5))).at(-1);
  if (msg.error) throw new Error(msg.error.message);
  return msg.result;
}

async function call(name, args) {
  const result = await rpc("tools/call", { name, arguments: args });
  const payload = result.structuredContent ?? JSON.parse(result.content[0].text);
  if (result.isError || payload.error) throw new Error(payload.error?.message ?? "datawebot returned an error");
  return payload;
}

// One search on one store (5 credits). Waits while datawebot is still reading the page.
export async function searchStore(site, query) {
  let r = await call("search_products", { site, query, country: "US", limit: 10, max_credits: 5 });
  const deadline = Date.now() + 150000;
  while (r.data.status === "working") {
    if (Date.now() > deadline) throw new Error("still working after 150 s");
    await new Promise((ok) => setTimeout(ok, 1000 * (r.data.check_after_seconds ?? 5)));
    r = await call("get_results", { request_id: r.data.request_id });
  }
  return r.data.products ?? [];
}
