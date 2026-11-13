#!/usr/bin/env node
/**
 * Email/mock_mcp_server.js
 * ─────────────────────────
 * A lightweight mock MCP server built with the official
 * @modelcontextprotocol/sdk package.
 *
 * Purpose:
 *   Expose a "send_email" tool that logs the received payload to stdout
 *   instead of actually sending an email.  Used for local development and
 *   integration testing without a real SMTP/email provider.
 *
 * Usage:
 *   node Email/mock_mcp_server.js
 *
 * The Python MCP client (Email/mcp_email_client.py) spawns this process
 * automatically via stdio transport.
 *
 * Install dependency (once, from the repo root or Email/ directory):
 *   npm install @modelcontextprotocol/sdk
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

// ── Server setup ──────────────────────────────────────────────────────────────
const server = new Server(
  {
    name: "mock-email-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// ── Tool registry ─────────────────────────────────────────────────────────────
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "send_email",
        description:
          "Mock email sender. Logs the email payload to the console instead of " +
          "actually delivering it. For development/testing only.",
        inputSchema: {
          type: "object",
          properties: {
            to_email: {
              type: "string",
              description: "Recipient email address.",
            },
            subject: {
              type: "string",
              description: "Email subject line.",
            },
            body: {
              type: "string",
              description: "Plain-text email body.",
            },
          },
          required: ["to_email", "subject", "body"],
        },
      },
    ],
  };
});

// ── Tool handler ──────────────────────────────────────────────────────────────
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (name === "send_email") {
    const { to_email, subject, body } = args;

    // Log to stderr so it doesn't interfere with the stdio MCP protocol
    // (stdout is reserved for MCP JSON-RPC messages).
    const border = "═".repeat(60);
    process.stderr.write(`\n${border}\n`);
    process.stderr.write(`📧 MOCK MCP EMAIL SERVER — email intercepted\n`);
    process.stderr.write(`${border}\n`);
    process.stderr.write(`TO:      ${to_email}\n`);
    process.stderr.write(`SUBJECT: ${subject}\n`);
    process.stderr.write(`BODY:\n${body}\n`);
    process.stderr.write(`${border}\n\n`);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            success: true,
            message: "Mock email logged to console — no real email was sent.",
            to_email,
            subject,
          }),
        },
      ],
    };
  }

  // Unknown tool
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify({
          success: false,
          message: `Unknown tool: ${name}`,
        }),
      },
    ],
    isError: true,
  };
});

// ── Start ─────────────────────────────────────────────────────────────────────
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // Log startup to stderr only — stdout is MCP wire protocol
  process.stderr.write("Mock MCP email server running on stdio transport.\n");
}

main().catch((err) => {
  process.stderr.write(`Fatal error: ${err}\n`);
  process.exit(1);
});

