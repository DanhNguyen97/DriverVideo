"""Approve or deny a paused tool call; shared by the CLI and the web page."""
from __future__ import annotations

from .orchestrator.queue import JobQueue


async def decide(pool, approval_id: str, status: str, by: str) -> str | None:
    """Record the decision. Returns the run id if the run was queued for resume.
    Raises LookupError when there is no pending approval with that id."""
    if status not in ("approved", "denied"):
        raise ValueError(status)
    async with pool.connection() as conn:
        row = await (await conn.execute(
            "UPDATE approvals SET status=%s, decided_by=%s, decided_at=now()"
            " WHERE id=%s AND status='pending' RETURNING run_id", (status, by, approval_id))).fetchone()
        if row is None:
            raise LookupError("no pending approval with that id")
        left = await (await conn.execute(
            "SELECT count(*) AS n FROM approvals WHERE run_id=%s AND status='pending'",
            (row["run_id"],))).fetchone()
    if left["n"] == 0:  # every pending call of this run decided -> resume it
        await JobQueue(pool).enqueue("resume_run", {"run_id": str(row["run_id"])})
        return str(row["run_id"])
    return None
