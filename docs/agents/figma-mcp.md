# Figma MCP

Use Figma MCP for design extraction, creation, debugging, and bidirectional token sync. Configure it through the active agent harness's MCP settings; no particular agent CLI or global config path is required.

## Connection

Either connect the official hosted Figma MCP server in your harness, or register Figma Console MCP as a local stdio server using the syntax supported by your MCP client:

```text
Command: npx
Arguments: -y figma-console-mcp@latest
Environment:
  FIGMA_ACCESS_TOKEN: <your-personal-access-token>
  ENABLE_MCP_APPS: true
```

Supply credentials through the harness's secret or environment configuration. Keep real tokens out of committed configuration and documentation. Verify the server is connected and exposes its tools before treating it as available.

## Usage

- Extract variables, components, styles, and design tokens.
- Export tokens or sync code-side token changes back to Figma.
- Inspect screenshots for visual comparison and debugging.
- Create or update components, frames, layouts, and variables when requested.

## References

- [Figma MCP documentation](https://help.figma.com/hc/en-us/articles/32132100833559)
- [Figma Console MCP](https://github.com/southleft/figma-console-mcp)
