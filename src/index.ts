import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod/v4';
import PuppeteerStealthPlugin from 'puppeteer-extra-plugin-stealth';
import TurndownService from 'turndown';
import puppeteer from 'puppeteer-extra';

const server = new McpServer({
  name: 'webfetch-mcp-server',
  version: '1.0.0',
});

// Initialize puppeteer-extra with stealth plugin
(puppeteer as any).use(PuppeteerStealthPlugin());

const DEFAULT_TIMEOUT_MS = 30000;

let browserInstance: any | null = null;

function createTurndownService(): TurndownService {
  const turndownService: any = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    emDelimiter: '_',
  });

  turndownService.remove(['script', 'style', 'noscript', 'iframe', 'svg', 'footer', 'header', 'nav', 'aside']);

  return turndownService;
}

async function getBrowser(): Promise<any> {
  if (!browserInstance) {
    browserInstance = await (puppeteer as any).launch({
      executablePath: '/usr/bin/chromium',
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--disable-web-security',
        '--disable-features=IsolateOrigins,site-per-process',
        '--disable-blink-features=AutomationControlled',
      ],
    });
  }
  return browserInstance;
}

async function fetchUrl(url: string): Promise<{ content: string; title?: string }> {
  const turndownService = createTurndownService();
  
  try {
    const browser = await getBrowser();

    let page: any | null = null;

    try {
      page = await browser.newPage();

      await page.setUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      );

      await page.setViewport({ width: 1280, height: 720 });

      const response = await page.goto(url, {
        waitUntil: 'networkidle2',
        timeout: DEFAULT_TIMEOUT_MS,
      });

      if (!response) {
        throw new Error('Failed to load URL');
      }

      if (response.status() === 403 || response.status() === 404 || response.status() >= 500) {
        const statusText = response.statusText();
        throw new Error(`HTTP error: ${response.status()} ${statusText}`);
      }

      await page.waitForSelector('body', { timeout: 5000 }).catch(() => {
        console.log('Body selector not found, continuing anyway');
      });

      const title = await page.title().catch(() => 'Unknown Title');

      const htmlContent = await page.evaluate(() => {
        if (!document.body) return '';
        
        const clone = document.body.cloneNode(true) as HTMLElement;
        
        const elementsToRemove = clone.querySelectorAll([
          'script', 'style', 'noscript', 'iframe', 'svg', 
          'footer', 'header', 'nav', 'aside', 
          '.ad', '.advertisement', '#ads', '#adsense',
          '.cookie-banner', '.consent-banner', '[role="alertdialog"]'
        ].join(','));

        elementsToRemove.forEach((el: Element) => el.remove());

        const links = clone.querySelectorAll('a');
        links.forEach((link: Element) => {
          const href = link.getAttribute('href');
          if (href && !href.startsWith('#') && !href.startsWith('mailto:') && !href.startsWith('tel:')) {
            link.textContent = `${link.textContent?.trim()} (${href})`;
          } else {
            link.replaceWith(link.textContent || '');
          }
        });

        const images = clone.querySelectorAll('img');
        images.forEach((img: Element) => {
          const alt = img.getAttribute('alt') || 'Image';
          const src = img.getAttribute('src');
          if (src) {
            img.replaceWith(`[Image: ${alt}](${src})`);
          } else {
            img.remove();
          }
        });

        clone.querySelectorAll('pre, code').forEach((el: Element) => {
          el.classList.add('code-block');
        });

        return clone.innerHTML;
      });

      if (!htmlContent || htmlContent.trim() === '') {
        throw new Error('Page content is empty or could not be extracted');
      }

      let markdown = turndownService.turndown(htmlContent);

      markdown = markdown.replace(/\n{3,}/g, '\n\n');
      markdown = markdown.replace(/  +/g, ' ');
      markdown = markdown.replace(/^ {2,}$/gm, '');

      const lines = markdown.split('\n').filter(line => !line.trim().match(/^[\-\*_]{3,}$/));
      markdown = lines.join('\n');

      if (markdown.length > 50000) {
        markdown = markdown.substring(0, 49997) + '...';
      }

      return { content: markdown.trim(), title };

    } finally {
      if (page && !page.isClosed()) {
        await page.close();
      }
    }

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    throw new Error(`Failed to fetch URL: ${errorMessage}`);
  }
}

server.registerTool(
  'fetch_url',
  {
    title: 'Fetch Web Page and Convert to Markdown',
    description: 'Fetches a webpage by URL, renders JavaScript content using Puppeteer, converts HTML to clean markdown, and returns the text. This tool is ideal for extracting readable content from websites for LLM analysis.',
    inputSchema: z.object({
      url: z.string().url().describe('The URL of the webpage to fetch'),
    }),
  },
  async ({ url }) => {
    try {
      const result = await fetchUrl(url);

      return {
        content: [
          {
            type: 'text' as const,
            text: `# ${result.title || 'Webpage Content'}\n\n${url}\n\n---\n\n${result.content}`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text' as const,
            text: `Error fetching URL: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
        isError: true,
      };
    }
  },
);

server.server.registerCapabilities({
  resources: {
    listChanged: false,
  },
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  
  console.error('Webfetch MCP Server running on stdio');
  console.error('Available tool: fetch_url - Fetch a webpage and convert to markdown');
}

main().catch((error) => {
  console.error('Fatal error in main():', error);
  process.exit(1);
});
