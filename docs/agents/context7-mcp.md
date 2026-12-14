# Context7 MCP

Use Context7 for current, version-specific library documentation, API examples, and setup guidance (Next.js 16, React 19, Prisma 7, Auth0 Next.js SDK v4, Tailwind CSS v4, Shopify Storefront/Admin GraphQL APIs, Resend). For Next.js work, also check `node_modules/next/dist/docs/` when present in the installed Next.js version.

## Connection

Register Context7 in the active agent harness's MCP settings using its supported HTTP transport. Configuration file locations and field names depend on the harness; this guide does not require a particular CLI or global config path.

- Server URL: `https://mcp.context7.com/mcp`
- Authentication: use the upstream-recommended `Authorization: Bearer <API_KEY>` header. An API key is recommended for higher rate limits.
- Obtain a key from the [Context7 dashboard](https://context7.com/dashboard).

Supply credentials through the harness's secret or environment configuration. If a key is stored in the project's ignored `.env.local`, explicitly arrange for the MCP client to load it; the file is not automatically read by every harness. Keep real keys out of committed configuration and documentation.

Consult the [upstream setup guide](https://github.com/upstash/context7#installation) for the current configuration syntax supported by your client. Verify that the server connects and exposes its tools before treating it as available.

## Usage

1. Call `resolve-library-id` with the library name and task to find the library ID. Skip this step when the exact Context7 ID is already known.
2. Call `query-docs` with that ID and a focused question. Include the project's library version when requesting examples or API guidance.
3. Apply the documentation to the installed version and the repository's rules.

## References

- [Context7](https://context7.com)
- [Upstream documentation and MCP tools](https://github.com/upstash/context7)
