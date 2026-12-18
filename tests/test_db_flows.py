"""Integration: Postgres queue, RAG, and the whole video pipeline with a scripted model."""
import asyncio

from harness.app import build
from harness.model.client import FakeModel, text_msg, tool_msg
from harness.orchestrator.queue import JobQueue
from harness.prompts.registry import PromptRegistry
from harness.rag.retriever import Retriever


async def test_queue_skip_locked_and_retry(pool):
    q = JobQueue(pool)
    for i in range(5):
        await q.enqueue("k", {"i": i})
    claimed = await asyncio.gather(*(q.claim() for _ in range(5)))
    assert len({j["id"] for j in claimed}) == 5         # no job handed out twice
    assert await q.claim() is None
    await q.fail(claimed[0], "boom")                      # attempts=1 < 3 -> requeued later
    async with pool.connection() as conn:
        row = await (await conn.execute("SELECT status, run_after > now() AS later FROM jobs WHERE id=%s",
                                        (claimed[0]["id"],))).fetchone()
    assert row["status"] == "queued" and row["later"]


async def test_rag_ingest_and_search(pool):
    r = Retriever(pool)
    await r.ingest("brand.md", "Giọng văn thương hiệu: vui vẻ, ngắn gọn.\n\nKhông dùng từ ngữ tiêu cực.")
    await r.ingest("faq.md", "Giờ mở cửa từ 8h đến 17h các ngày trong tuần.")
    hits = await r.search("giọng văn thương hiệu", k=1)
    assert hits[0]["source"] == "brand.md"


async def drain(h):
    while (job := await h.queue.claim()) is not None:
        await h.handlers()[job["kind"]](job["payload"])
        await h.queue.complete(job["id"])


def publish_from_draft(request):
    """Scripted turn that reads post_id from the draft_post tool result."""
    import json
    result = request["messages"][-1]["content"][0]["content"]
    return tool_msg("publish_post", {"post_id": json.loads(result)["post_id"]}, "p2")


async def test_video_pipeline_end_to_end_with_approval(pool, tmp_path, monkeypatch):
    from harness.agents import video
    monkeypatch.setattr(video, "RENDERER", video.StoryboardRenderer(str(tmp_path)))
    await PromptRegistry(pool).sync_from_dir()
    script = {
        "title": "Lái xe trời mưa", "hook": "90% tài xế mắc lỗi này khi trời mưa!",
        "scenes": [{"narration": "Bật đèn sớm.", "visual": "Cận cảnh công tắc đèn", "duration_s": 5},
                   {"narration": "Giữ khoảng cách gấp đôi.", "visual": "Flycam đường mưa", "duration_s": 8}],
        "caption": "3 mẹo lái xe mùa mưa", "hashtags": ["#laixe"],
    }
    model = FakeModel([
        text_msg("Research notes: ..."),                                                    # researcher
        tool_msg("save_video_script", {"brief": "mẹo lái xe mưa", "script": script}, "s1"),  # scriptwriter
        text_msg("project saved, 13s"),
        tool_msg("draft_post", {"platform": "tiktok", "content": "3 mẹo lái xe mùa mưa #laixe"}, "p1"),
        publish_from_draft,
        text_msg("tiktok: published"),
    ])
    h = await build(model=model)
    wf_id = await h.orchestrator.start("video_pipeline", {
        "brief": "mẹo lái xe mưa", "audience": "tài xế trẻ", "platforms": ["tiktok"]})
    await drain(h)

    async with pool.connection() as conn:
        wf = await (await conn.execute("SELECT status, steps FROM workflow_runs WHERE id=%s", (wf_id,))).fetchone()
        appr = await (await conn.execute("SELECT id, tool FROM approvals WHERE status='pending'")).fetchone()
    assert wf["steps"]["render"]["status"] == "done"
    assert wf["steps"]["publish"]["status"] == "awaiting_approval"
    assert appr["tool"] == "publish_post"

    # human approves -> resume job -> run finishes -> workflow succeeds
    from harness.cli import _decide
    await _decide(str(appr["id"]), "approved", "test")
    await drain(h)
    async with pool.connection() as conn:
        wf = await (await conn.execute("SELECT status FROM workflow_runs WHERE id=%s", (wf_id,))).fetchone()
        post = await (await conn.execute("SELECT status, external_id FROM social_posts")).fetchone()
        traces = await (await conn.execute("SELECT count(*) AS n FROM trace_events")).fetchone()
    assert wf["status"] == "succeeded"
    assert post["status"] == "published" and post["external_id"].startswith("dryrun-")
    assert traces["n"] > 5
