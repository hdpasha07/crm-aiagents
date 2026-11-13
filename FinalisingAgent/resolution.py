"""
FinalisingAgent/resolution.py
─────────────────────────────
Closed-Loop Resolution Email Agent.

Triggered as a FastAPI BackgroundTask when an employee resolves a ticket.
Steps:
  1. Build a prompt from the employee's shorthand notes + original complaint.
  2. Call the LLM to draft a polished, customer-facing resolution email.
  3. Pass the draft to send_email_via_mcp() which delivers it through the
     local MCP email server.

All steps are wrapped in try/except with structured Python logging so silent
failures are always surfaced in the server log.
"""

import asyncio
import logging

from Agent.llm import get_llm
from Email.email_service import send_email_via_mcp

# ── Logging setup ──────────────────────────────────────────────────────────────
logger = logging.getLogger(__name__)

if not logger.handlers:
    _handler = logging.StreamHandler()
    _handler.setFormatter(
        logging.Formatter(
            fmt="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
            datefmt="%Y-%m-%dT%H:%M:%S",
        )
    )
    logger.addHandler(_handler)
    logger.setLevel(logging.INFO)

# ── Prompt template ────────────────────────────────────────────────────────────
_EMAIL_DRAFT_PROMPT = """\
You are a professional customer-support email writer for an e-commerce company.

An employee has resolved a customer complaint and left the following internal notes:

INTERNAL NOTES:
{employee_notes}

ORIGINAL COMPLAINT FROM CUSTOMER:
{complaint_text}

Your task:
Write a polite, empathetic, and professional email TO THE CUSTOMER that:
- Acknowledges their issue.
- Clearly explains what action has been taken (using the notes above as your source of truth).
- Avoids internal jargon or placeholder text.
- Ends with a friendly closing and an invitation to reach out if they need anything else.

Output ONLY the email body text (no subject line, no headers).
"""


def trigger_resolution_email_agent(
    complaint_id: str,
    customer_email: str,
    complaint_text: str,
    employee_notes: str,
) -> None:
    """
    Synchronous entry-point called by FastAPI BackgroundTasks.
    Bridges to the async MCP client by running an event loop internally.

    Args:
        complaint_id:    UUID of the resolved complaint (for log correlation).
        customer_email:  Recipient address for the resolution email.
        complaint_text:  Original sanitised complaint text from the database.
        employee_notes:  Shorthand resolution notes entered by the employee.
    """
    logger.info(
        "[complaint=%s] Resolution email agent STARTED. Customer: %s",
        complaint_id,
        customer_email,
    )

    try:
        # ── Step 1: Build prompt ───────────────────────────────────────────────
        prompt = _EMAIL_DRAFT_PROMPT.format(
            employee_notes=employee_notes.strip(),
            complaint_text=complaint_text.strip(),
        )
        logger.info("[complaint=%s] Prompt constructed (%d chars).", complaint_id, len(prompt))

        # ── Step 2: LLM Draft ─────────────────────────────────────────────────
        try:
            llm = get_llm()
            response = llm.invoke(prompt)
            if isinstance(response.content, list):
                email_body = "".join(
                 part.get("text", "") if isinstance(part, dict) else str(part)
                for part in response.content
                ).strip()
            else:
                email_body = str(response.content).strip()
            logger.info(
                "[complaint=%s] LLM draft generated successfully (%d chars).",
                complaint_id,
                len(email_body),
            )
        except Exception as llm_exc:
            logger.error(
                "[complaint=%s] LLM generation FAILED: %s",
                complaint_id,
                llm_exc,
                exc_info=True,
            )
            # Graceful fallback: send a generic resolution notice so the
            # customer is at least informed.
            email_body = (
                "Dear Customer,\n\n"
                "We wanted to let you know that your recent support request has been resolved by our team. "
                "If you have any further questions, please don't hesitate to contact us.\n\n"
                "Best regards,\nCustomer Support"
            )
            logger.info(
                "[complaint=%s] Using fallback email body after LLM failure.", complaint_id
            )

        # ── Step 3: MCP Send ──────────────────────────────────────────────────
        subject = f"Your Support Request Has Been Resolved – Ticket #{complaint_id[:8].upper()}"
        logger.info(
            "[complaint=%s] Invoking MCP email send. Subject: '%s'",
            complaint_id,
            subject,
        )

        try:
            asyncio.run(
                send_email_via_mcp(
                    to_email=customer_email,
                    subject=subject,
                    body=email_body,
                )
            )
            logger.info(
                "[complaint=%s] MCP email send COMPLETED successfully.", complaint_id
            )
        except Exception as mcp_exc:
            logger.error(
                "[complaint=%s] MCP email send FAILED: %s",
                complaint_id,
                mcp_exc,
                exc_info=True,
            )

    except Exception as top_exc:
        logger.error(
            "[complaint=%s] Unhandled exception in resolution email agent: %s",
            complaint_id,
            top_exc,
            exc_info=True,
        )
    finally:
        logger.info(
            "[complaint=%s] Resolution email agent FINISHED.", complaint_id
        )
