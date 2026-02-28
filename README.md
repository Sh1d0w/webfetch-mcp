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

### Using Docker with docker-compose

Build and run the server:

```bash
docker-compose build
docker-compose up -d
```

### Using Docker without docker-compose (Recommended for LM Studio)

**Why use `docker run` instead of `exec`?**  
The container needs to start fresh each time MCP connects. Using `docker run --rm` ensures a clean state and avoids issues with containers stuck in restarting loops.

Build the image:

```bash
make build
# or: docker build -t webfetch-mcp-server .
```

Run the container manually (keeps it running):

```bash
make run
# or: docker run -d --rm --name webfetch-mcp-server webfetch-mcp-server
```

Test it runs correctly:

```bash
make debug
# or: docker run --rm webfetch-mcp-server
```

### Using Make (Recommended)

A `Makefile` is included for easy management:

```bash
make build      # Build the Docker image
make run        # Start container in background
make stop       # Stop the container
make clean      # Remove container and image
make logs       # Follow container logs
make debug      # Run in foreground to see output
```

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

### LM Studio (Without docker-compose)

**Important:** Use `docker run --rm` instead of `docker exec`. This ensures the container starts fresh for each MCP connection, avoiding issues with containers stuck in restarting loops.

In LM Studio MCP settings:

- **Name**: webfetch
- **Type**: stdio
- **Command**: `docker`
- **Arguments**: `run --rm -i --entrypoint node webfetch-mcp-server dist/index.js`

**Why this works:**
- `--rm`: Automatically removes container after exit (clean state each time)
- `-i`: Keeps stdin open for MCP communication
- `--entrypoint node`: Overrides the Dockerfile entrypoint to run your script directly
- No need for a persistent container - LM Studio starts it on-demand

**Alternative: Persistent Container**

If you prefer keeping a container running (like with docker-compose):

1. Start once: `docker run -d --name webfetch-mcp-server webfetch-mcp-server`
2. Use in LM Studio:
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
      args: ['run', '--rm', '-i', '--entrypoint', 'node', 'webfetch-mcp-server', 'dist/index.js']
    }
  }
}
```

## Why Xvfb is Required

Even in "headless" mode, Chromium/Puppeteer requires an X server for rendering. The Dockerfile includes:

- **Xvfb** (X Virtual Framebuffer): Provides a virtual display
- **DISPLAY=:99**: Tells Chromium to use the virtual display
- **Startup script**: Starts Xvfb before running Node.js

Without Xvfb, Puppeteer will crash immediately after starting, causing the container to restart in a loop.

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

Build with Make (recommended):

```bash
make build
```

Or directly with Docker:

```bash
docker build -t webfetch-mcp-server .
```

Run the container:

```bash
make run
# or: docker run -d --name webfetch-mcp-server webfetch-mcp-server
```

## Troubleshooting

### Container keeps restarting / "Container is not running"

**Cause:** Puppeteer needs a virtual display (Xvfb) even in headless mode. Chromium's headless mode still requires an X server for rendering.

**Solution:** The Dockerfile includes Xvfb automatically. If you're using a custom setup, ensure:
1. Install Xvfb: `apk add xvfb` (Alpine) or `apt-get install xvfb` (Debian/Ubuntu)
2. Start Xvfb before running Chromium: `Xvfb :99 -screen 0 1024x768x24 &`
3. Set DISPLAY env var: `export DISPLAY=:99`

### "Connection closed" / MCP error -32000

**Cause:** Container crashed or is restarting when LM Studio tries to connect.

**Solution:** Use `docker run --rm` instead of `docker exec`. This ensures a fresh container start each time, avoiding issues with containers stuck in restart loops. See "LM Studio (Without docker-compose)" above.

### Check container logs

```bash
make logs
# or: docker logs -f webfetch-mcp-server
```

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
