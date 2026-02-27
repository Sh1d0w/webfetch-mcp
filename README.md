# WebFetch MCP Server

An MCP (Model Context Protocol) server that fetches webpages by URL, renders JavaScript using Puppeteer with stealth plugins to avoid bot detection, converts the HTML content to clean Markdown, and returns it for LLM analysis.

## Features

- **JavaScript Rendering**: Uses Puppeteer with stealth plugin to render dynamic content
- **Bot Evasion**: Stealth plugins prevent detection as a bot
- **Markdown Conversion**: Converts HTML to clean, readable Markdown using Turndown
- **Content Filtering**: Removes ads, scripts, styles, and other non-essential elements
- **Link Preservation**: Maintains links with their URLs for context
- **Image References**: Preserves image alt text and sources as markdown references

## Quick Start

### Using Docker (Recommended)

Build and run the server:

```bash
docker-compose build
docker-compose up -d
```

The server runs using stdio transport, which is ideal for MCP clients.

### Running Locally

Install dependencies:

```bash
npm install
```

Run in development mode:

```bash
npm run dev
```

Or build and run:

```bash
npm run build
npm start
```

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PUPPETEER_SKIP_CHROMIUM_DOWNLOAD` | Skip Chromium download (use system) | `true` |
| `PUPPETEER_EXECUTABLE_PATH` | Path to Chromium executable | `/usr/bin/chromium-browser` |

## MCP Client Configuration

### Cursor

Add to your `.cursorrules` or Cursor MCP settings:

```json
{
  "mcpServers": {
    "webfetch": {
      "command": "docker",
      "args": ["exec", "-i", "webfetch-mcp-server", "node", "dist/index.js"]
    }
  }
}
```

### Claude Desktop (macOS)

Edit `~/Library/Application Support/Claude/claude_config.json`:

```json
{
  "mcpServers": {
    "webfetch": {
      "command": "docker",
      "args": ["exec", "-i", "webfetch-mcp-server", "node", "dist/index.js"]
    }
  }
}
```

### Claude Desktop (Linux)

Edit `~/.config/claude/claude_config.json`:

```json
{
  "mcpServers": {
    "webfetch": {
      "command": "docker",
      "args": ["exec", "-i", "webfetch-mcp-server", "node", "dist/index.js"]
    }
  }
}
```

### LM Studio

In LM Studio MCP settings, add a new server:

- **Name**: webfetch
- **Type**: stdio
- **Command**: `docker`
- **Arguments**: `exec -i webfetch-mcp-server node dist/index.js`

### opencode

Add to your opencode configuration:

```typescript
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

// In your config file
{
  mcpServers: {
    webfetch: {
      command: 'docker',
      args: ['exec', '-i', 'webfetch-mcp-server', 'node', 'dist/index.js']
    }
  }
}
```

## Available Tools

### `fetch_url`

Fetches a webpage and converts it to Markdown.

**Parameters:**
- `url` (string, required): The URL of the webpage to fetch

**Returns:**
- Clean Markdown content with title and URL header
- Error message if fetching fails

**Example Usage:**

```markdown
User: Please analyze this article about MCP protocol
Assistant: [calls tool] fetch_url with url="https://modelcontextprotocol.io"
```

## Output Format

The server returns content in the following format:

```markdown
# Page Title

https://example.com

---

[Clean markdown content here...]
```

### Content Processing

- Removes `<script>`, `<style>`, `nav`, `footer`, `header`, `aside` elements
- Strips advertisement containers (`.ad`, `.advertisement`, `#ads`)
- Removes cookie consent banners
- Converts links to include their URLs in parentheses
- Preserves images as markdown references with alt text
- Maintains code blocks formatting
- Normalizes whitespace and removes excessive line breaks

## Building for Production

```bash
docker build -t webfetch-mcp-server .
```

Run the container:

```bash
docker run -d --name webfetch-mcp-server webfetch-mcp-server
```

## Troubleshooting

### "Failed to initialize browser"

Ensure Chromium is installed in your environment. In Docker, it's included automatically.

### Connection Timeout

The default timeout is 30 seconds. For slower websites, you may need to increase this in the source code.

### Stealth Detection Bypassed

Some websites have advanced bot detection. The stealth plugin helps but cannot guarantee bypass for all sites.

## Development

Run tests:

```bash
npm test
```

Lint and type-check:

```bash
npm run lint
npm run typecheck
```

## License

MIT License - See LICENSE file for details.
