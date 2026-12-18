"""Layer 10 — worker: claims jobs and dispatches them."""
from __future__ import annotations

import asyncio
import traceback
from typing import Any, Awaitable, Callable

import structlog

from .queue import JobQueue

log = structlog.get_logger("harness.worker")


async def run_worker(queue: JobQueue, handlers: dict[str, Callable[[dict], Awaitable[Any]]],
                     concurrency: int = 4, poll_seconds: float = 1.0,
                     stop: asyncio.Event | None = None) -> None:
    stop = stop or asyncio.Event()

    async def loop(i: int) -> None:
        while not stop.is_set():
            job = await queue.claim(list(handlers))
            if job is None:
                try:
                    await asyncio.wait_for(stop.wait(), poll_seconds)
                except asyncio.TimeoutError:
                    pass
                continue
            log.info("job.start", worker=i, id=job["id"], kind=job["kind"])
            try:
                await handlers[job["kind"]](job["payload"])
                await queue.complete(job["id"])
                log.info("job.done", id=job["id"])
            except Exception as exc:
                log.error("job.failed", id=job["id"], error=repr(exc))
                await queue.fail(job, traceback.format_exc())

    await queue.reap_stale()
    await asyncio.gather(*(loop(i) for i in range(concurrency)))
