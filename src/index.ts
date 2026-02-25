#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const DOH = "https://cloudflare-dns.com/dns-query";
const RATE_LIMIT_MS = 100;
let last = 0;

async function dnsQuery(name: string, type: string): Promise<any> {
  const now = Date.now(); if (now - last < RATE_LIMIT_MS) await new Promise((r) => setTimeout(r, RATE_LIMIT_MS - (now - last)));
  last = Date.now();
  const res = await fetch(`${DOH}?name=${encodeURIComponent(name)}&type=${type}`, { headers: { Accept: "application/dns-json" } });
  if (!res.ok) throw new Error(`DNS ${res.status}`);
  return res.json();
}

const server = new McpServer({ name: "mcp-dns-lookup", version: "1.0.0" });

server.tool("resolve", "Resolve DNS records for a domain.", {
  domain: z.string(), type: z.enum(["A", "AAAA", "CNAME", "MX", "NS", "TXT", "SOA", "SRV", "CAA", "PTR"]).default("A"),
}, async ({ domain, type }) => {
  const d = await dnsQuery(domain, type);
  return { content: [{ type: "text" as const, text: JSON.stringify({
    domain, queryType: type, status: d.Status === 0 ? "OK" : `Error ${d.Status}`,
    answers: d.Answer?.map((a: any) => ({ name: a.name, type: a.type, ttl: a.TTL, data: a.data })),
  }, null, 2) }] };
});

server.tool("full_lookup", "Get all common DNS records for a domain at once.", {
  domain: z.string(),
}, async ({ domain }) => {
  const types = ["A", "AAAA", "MX", "NS", "TXT", "CNAME"];
  const results: Record<string, any[]> = {};
  for (const type of types) {
    const d = await dnsQuery(domain, type);
    if (d.Answer?.length) results[type] = d.Answer.map((a: any) => a.data);
  }
  return { content: [{ type: "text" as const, text: JSON.stringify({ domain, records: results }, null, 2) }] };
});

server.tool("reverse_lookup", "Reverse DNS lookup for an IP.", {
  ip: z.string(),
}, async ({ ip }) => {
  const parts = ip.split(".").reverse();
  const ptr = `${parts.join(".")}.in-addr.arpa`;
  const d = await dnsQuery(ptr, "PTR");
  return { content: [{ type: "text" as const, text: JSON.stringify({
    ip, hostname: d.Answer?.[0]?.data || null, records: d.Answer,
  }, null, 2) }] };
});

server.tool("check_propagation", "Check DNS propagation across multiple resolvers.", {
  domain: z.string(), type: z.enum(["A", "AAAA", "MX", "NS", "TXT", "CNAME"]).default("A"),
}, async ({ domain, type }) => {
  const resolvers = [
    { name: "Cloudflare", url: "https://cloudflare-dns.com/dns-query" },
    { name: "Google", url: "https://dns.google/resolve" },
  ];
  const results = await Promise.all(resolvers.map(async (r) => {
    try {
      const res = await fetch(`${r.url}?name=${encodeURIComponent(domain)}&type=${type}`, { headers: { Accept: "application/dns-json" } });
      const d = await res.json();
      return { resolver: r.name, answers: d.Answer?.map((a: any) => a.data) || [] };
    } catch (e: any) { return { resolver: r.name, error: e.message }; }
  }));
  return { content: [{ type: "text" as const, text: JSON.stringify({ domain, type, results }, null, 2) }] };
});

server.tool("check_dnssec", "Check DNSSEC status for a domain.", {
  domain: z.string(),
}, async ({ domain }) => {
  const d = await dnsQuery(domain, "A");
  return { content: [{ type: "text" as const, text: JSON.stringify({
    domain, dnssecEnabled: d.AD === true, status: d.AD ? "DNSSEC validated" : "No DNSSEC or not validated",
  }, null, 2) }] };
});

async function main() { const t = new StdioServerTransport(); await server.connect(t); }
main().catch((e) => { console.error("Fatal:", e); process.exit(1); });
