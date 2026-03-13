/**
 * day-planner-mcp — MCP App server
 *
 * Uses the official MCP Apps pattern:
 *   - registerAppTool: declares the UI resource alongside the tool
 *   - registerAppResource: serves the bundled HTML to the host
 *   - HTTP transport: required for MCP Apps rendering
 *
 * Run: npm run serve
 * Connects to Claude Desktop via: { "url": "http://localhost:3456/mcp" }
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import {
  registerAppResource,
  RESOURCE_MIME_TYPE,
} from '@modelcontextprotocol/ext-apps/server';
import cors from 'cors';
import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerDayPlannerTools } from './tools/dayPlanner.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── Server initialization ──────────────────────────────────────────────────

const server = new McpServer({
  name: 'day-planner-mcp',
  version: '1.0.0',
});

// Register day planner tools (load_day_planner + handle_day_planner_action)
registerDayPlannerTools(server);

// Register the UI resource — served when host requests the MCP App HTML
const resourceUri = 'ui://day-planner/app.html';

registerAppResource(
  server,
  resourceUri,
  resourceUri,
  { mimeType: RESOURCE_MIME_TYPE },
  async () => {
    const htmlPath = path.join(__dirname, '..', 'dist', 'mcp-app.html');
    const html = await fs.readFile(htmlPath, 'utf-8');
    return {
      contents: [{ uri: resourceUri, mimeType: RESOURCE_MIME_TYPE, text: html }],
    };
  },
);

// ── Transport selection ────────────────────────────────────────────────────

const TRANSPORT = process.env.TRANSPORT ?? 'stdio';

if (TRANSPORT === 'http') {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', server: 'day-planner-mcp', version: '1.0.0' });
  });

  app.post('/mcp', async (req, res) => {
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    res.on('close', () => transport.close());
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });

  const PORT = parseInt(process.env.PORT ?? '3456');
  app.listen(PORT, () => {
    console.error(`day-planner-mcp running on http://localhost:${PORT}/mcp`);
  });
} else {
  const transport = new StdioServerTransport();
  server.connect(transport).catch(err => {
    console.error('Server error:', err);
    process.exit(1);
  });
}
