import { createRequire } from "module";
import path from "path";
import { fileURLToPath } from "url";
import nodemailer from "nodemailer";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

// 1. Explicitly load .env using dotenv at the very top
const require = createRequire(import.meta.url);
const dotenv = require("dotenv");

// Load from current working directory and parent directory if located in Customer-Support-Agent
dotenv.config();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "..", ".env") });
dotenv.config({ path: path.resolve(__dirname, ".env") });

// MCP Server Setup
const server = new Server(
  {
    name: "nodemailer-email-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Register Tool
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "send_email",
        description:
          "Sends an email via Nodemailer using Gmail SMTP settings.",
        inputSchema: {
          type: "object",
          properties: {
            to: {
              type: "string",
              description: "Recipient email address.",
            },
            to_email: {
              type: "string",
              description: "Recipient email address (alias for to).",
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
          required: ["subject", "body"],
        },
      },
    ],
  };
});

// Tool Execution Handler
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (name === "send_email") {
    try {
      const user = process.env.SMTP_USER || process.env.EMAIL_ADDRESS;
      const pass = process.env.SMTP_PASS || process.env.EMAIL_PASSWORD;

      // 5. If SMTP_USER or SMTP_PASS are undefined, throw an error immediately before attempting to send
      if (!user || !pass) {
        throw new Error(
          "SMTP_USER or SMTP_PASS is undefined in environment variables. Please configure them in your .env file."
        );
      }

      const recipient = args.to || args.to_email;
      if (!recipient) {
        throw new Error("Recipient address ('to' or 'to_email') is required.");
      }

      // Configure Gmail SMTP transport
      const transporter = nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 587,
        secure: false, // port 587 uses STARTTLS
        auth: {
          user: user,
          pass: pass,
        },
      });

      // 2. MUST await the transporter.sendMail() call inside try/catch
      const info = await transporter.sendMail({
        from: user,
        to: recipient,
        subject: args.subject,
        text: args.body,
      });

      // 4. Return success response (no console.log or console.error to keep stdio JSON-RPC intact)
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              message: `Email successfully sent to ${recipient}`,
              messageId: info.messageId,
              response: info.response,
            }),
          },
        ],
      };
    } catch (err) {
      // 3 & 4. Return { success: false, error: err.message } back to Python via MCP response
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              error: err.message,
            }),
          },
        ],
        isError: true,
      };
    }
  }

  return {
    content: [
      {
        type: "text",
        text: JSON.stringify({
          success: false,
          error: `Unknown tool: ${name}`,
        }),
      },
    ],
    isError: true,
  };
});

// Server Startup
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  // If fatal, exit cleanly without printing to stdout
  process.exit(1);
});
