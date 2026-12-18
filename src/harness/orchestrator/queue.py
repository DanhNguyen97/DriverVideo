"""Layer 10 — Postgres job queue (FOR UPDATE SKIP LOCKED)."""
from __future__ import annotations

import json
from datetime import datetime


class JobQueue:
    def __init__(self, pool) -> None:
        self.pool = pool

    async def enqueue(self, kind: str, payload: dict, run_after: datetime | None = None,
                      max_attempts: int = 3) -> int:
        async with self.pool.connection() as conn:
            row = await (await conn.execute(
                "INSERT INTO jobs (kind, payload, run_after, max_attempts)"
                " VALUES (%s,%s,COALESCE(%s, now()),%s) RETURNING id",
                (kind, json.dumps(payload, ensure_ascii=False, default=str), run_after, max_attempts))).fetchone()
        return row["id"]

    async def claim(self, kinds: list[str] | None = None) -> dict | None:
        async with self.pool.connection() as conn:
            return await (await conn.execute(
                "UPDATE jobs SET status='running', locked_at=now(), attempts=attempts+1"
                " WHERE id = (SELECT id FROM jobs WHERE status='queued' AND run_after <= now()"
                "   AND (%s::text[] IS NULL OR kind = ANY(%s::text[]))"
                "   ORDER BY run_after, id FOR UPDATE SKIP LOCKED LIMIT 1)"
                " RETURNING *", (kinds, kinds))).fetchone()

    async def complete(self, job_id: int) -> None:
        async with self.pool.connection() as conn:
            await conn.execute("UPDATE jobs SET status='done', locked_at=NULL WHERE id=%s", (job_id,))

    async def fail(self, job: dict, error: str) -> None:
        """Retry with exponential backoff (20s, 40s, 80s…) until max_attempts."""
        async with self.pool.connection() as conn:
            await conn.execute(
                "UPDATE jobs SET last_error=%s, locked_at=NULL,"
                " status = CASE WHEN attempts >= max_attempts THEN 'failed' ELSE 'queued' END,"
                " run_after = now() + make_interval(secs => 10 * power(2, attempts))"
                " WHERE id=%s", (error[:4000], job["id"]))

    async def reap_stale(self, minutes: int = 30) -> int:
        """Requeue jobs whose worker died mid-run."""
        async with self.pool.connection() as conn:
            cur = await conn.execute(
                "UPDATE jobs SET status='queued', locked_at=NULL WHERE status='running'"
                " AND locked_at < now() - make_interval(mins => %s)", (minutes,))
            return cur.rowcount
