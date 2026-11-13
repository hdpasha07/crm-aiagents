"""
Email/email_service.py
──────────────────────
Email service supporting:
1. Standard legacy synchronous send_complaint_email / send_email.
2. Async MCP-based send_email_via_mcp using stdio_client and ClientSession
   pointing to the local Node.js MCP server (email_mcp_server.js).
"""

import asyncio
import logging
import os
from typing import Dict, Any

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

logger = logging.getLogger(__name__)

# Default script path points to the new production email_mcp_server.js
_DEFAULT_SERVER_SCRIPT = os.path.join(
    os.path.dirname(__file__), "email_mcp_server.js"
)
MCP_SERVER_SCRIPT = os.getenv("MCP_SERVER_SCRIPT", _DEFAULT_SERVER_SCRIPT)
MCP_SERVER_CMD = os.getenv("MCP_SERVER_CMD", "node")


async def send_email_via_mcp(to_email: str, subject: str, body: str) -> Dict[str, Any]:
    """
    Connect to the local Node.js MCP stdio server (email_mcp_server.js),
    call the 'send_email' tool, and return the execution result.

    Args:
        to_email: Recipient email address.
        subject:  Email subject line.
        body:     Plain-text email body.

    Returns:
        Dict with success status and server response details.
    """
    logger.info(
        "Connecting to MCP email server: %s %s", MCP_SERVER_CMD, MCP_SERVER_SCRIPT
    )

    server_params = StdioServerParameters(
        command=MCP_SERVER_CMD,
        args=[MCP_SERVER_SCRIPT],
        env=None,  # Inherit current environment variables (SMTP_USER, SMTP_PASS, etc.)
    )

    async with stdio_client(server_params) as (read_stream, write_stream):
        async with ClientSession(read_stream, write_stream) as session:
            await session.initialize()
            logger.info("MCP email session initialized successfully.")

            tools_result = await session.list_tools()
            tool_names = [tool.name for tool in tools_result.tools]

            if "send_email" not in tool_names:
                raise RuntimeError(
                    f"MCP server does not expose 'send_email' tool. Available tools: {tool_names}"
                )

            logger.info("Calling MCP 'send_email' tool for recipient: %s", to_email)
            result = await session.call_tool(
                "send_email",
                arguments={
                    "to": to_email,
                    "to_email": to_email,
                    "subject": subject,
                    "body": body,
                },
            )

            if result.content:
                raw_text = (
                    result.content[0].text
                    if hasattr(result.content[0], "text")
                    else str(result.content[0])
                )
                logger.info("MCP 'send_email' response: %s", raw_text)

                # If MCP level error occurred
                if getattr(result, "isError", False):
                    raise RuntimeError(f"MCP server reported tool error: {raw_text}")

                # Check JSON payload for success: false
                try:
                    import json
                    parsed = json.loads(raw_text)
                    if parsed.get("success") is False:
                        raise RuntimeError(f"MCP email dispatch failed: {parsed.get('error', raw_text)}")
                    return parsed
                except json.JSONDecodeError:
                    return {"success": True, "raw": raw_text}
            else:
                return {"success": True, "raw": ""}


# ── Synchronous helper functions ──────────────────────────────────────────────
def send_email(to_email: str, subject: str, body: str) -> bool:
    print(f"\n{'='*50}")
    print(f"📧 EMAIL DISPATCH TO: {to_email}")
    print(f"SUBJECT: {subject}")
    print(f"BODY:\n{body}")
    print(f"{'='*50}\n")
    return True


def send_complaint_email(to_email: str, subject: str, body: str) -> bool:
    return send_email(to_email, subject, body)
