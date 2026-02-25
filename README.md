# mcp-dns-lookup

Resolve DNS records via DNS-over-HTTPS (Cloudflare/Google), check propagation and DNSSEC.

> **Free API** — No API key required.

## Tools

| Tool | Description |
|------|-------------|
| `resolve` | Resolve DNS records for a domain. |
| `full_lookup` | Get all common DNS records for a domain at once. |
| `reverse_lookup` | Reverse DNS lookup for an IP. |
| `check_propagation` | Check DNS propagation across multiple resolvers. |
| `check_dnssec` | Check DNSSEC status for a domain. |

## Installation

```bash
git clone https://github.com/PetrefiedThunder/mcp-dns-lookup.git
cd mcp-dns-lookup
npm install
npm run build
```

## Usage with Claude Desktop

Add to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "dns-lookup": {
      "command": "node",
      "args": ["/path/to/mcp-dns-lookup/dist/index.js"]
    }
  }
}
```

## Usage with npx

```bash
npx mcp-dns-lookup
```

## License

MIT
