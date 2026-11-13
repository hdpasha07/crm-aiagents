"""
Email/mcp_email_client.py
─────────────────────────
Re-exports send_email_via_mcp from Email.email_service for backward compatibility.
"""

from Email.email_service import (
    send_email_via_mcp,
    MCP_SERVER_SCRIPT,
    MCP_SERVER_CMD,
)

__all__ = ["send_email_via_mcp", "MCP_SERVER_SCRIPT", "MCP_SERVER_CMD"]
