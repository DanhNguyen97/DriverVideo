# Agent Harness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harness 10 tầng (model API → orchestrator) bằng Python + PostgreSQL, làm nền cho video agent và agent tự động đăng bài.

**Architecture:** Mỗi tầng là một package trong `harness/src/harness/`. `AgentRunner` (tầng 10) ghép tầng 1–9 thành vòng lặp model ↔ tool; `JobQueue` + `Workflow` chạy pipeline nhiều agent trên Postgres. Spec: `docs/superpowers/specs/2026-12-17-agent-harness-design.md`.

**Tech Stack:** Python 3.12, `anthropic`, `psycopg` 3 (async pool), PostgreSQL 16 + pgvector, `mcp`, Pydantic v2, structlog, Typer, pytest.

Trạng thái: ✅ = đã có khung code chạy được + test; ⬜ = việc tiếp theo.

---

### Task 0: Hạ tầng ✅

**Files:** `harness/pyproject.toml`, `harness/Dockerfile`, `harness/docker-compose.yml`, `harness/.env.example`, `harness/migrations/001_init.sql`, `harness/src/harness/{config,db}.py`

- [x] docker-compose: `pgvector/pgvector:pg16` + service `app`
- [x] Migration 001: prompts, agents, runs, trace_events, documents, tool_permissions, approvals, jobs, workflow_runs, video_projects, social_posts
- [x] `harness migrate` áp migration theo thứ tự, ghi `schema_migrations`

### Task 1: Model API ✅ — `model/client.py`, test `tests/test_model.py`
- [x] `ModelClient.create()` — effort, `fallbacks: "default"` (beta), trả về message
- [x] `FakeModel` cho test

### Task 2: System prompt ✅ — `prompts/registry.py`, `harness/prompts/*.md`
- [x] Version theo hash nội dung, `sync_from_dir()`
- [x] Render biến ổn định; biến volatile tách riêng

### Task 3: Log · trace ✅ — `observability/tracer.py`
- [x] `Tracer.span()` ghi `trace_events` (parent span, latency, token, cache)

### Task 4: RAG ✅ — `rag/`
- [x] `chunk_text`, `HashEmbedder`, `Retriever.ingest/search`, tool `search_knowledge`
- [ ] ⬜ Thay `HashEmbedder` bằng embedder thật (Voyage…), đổi `HARNESS_EMBEDDING_DIM` + migration

### Task 5: MCP · tools ✅ — `tools/registry.py`, `tools/mcp_adapter.py`
- [x] Decorator `@registry.tool(risk=...)`, validate input bằng Pydantic
- [x] `McpServer` (stdio) đăng ký `mcp__<server>__<tool>`

### Task 6: Phân quyền ✅ — `permissions/`
- [x] `PolicyEngine` (rule DB + mặc định theo risk), `ApprovalGate` (DB / auto)
- [x] Run dừng ở `awaiting_approval`, resume qua job

### Task 7: Prompt injection ✅ — `security/injection.py`, test `tests/test_injection.py`
- [x] `wrap_untrusted`, `scan`, taint → nâng quyền lên `ask`

### Task 8: Guardrails ✅ — `guardrails/`, test `tests/test_guardrails.py`
- [x] MaxLength, PiiRedactor, BlockList, PlatformLimits, Budget

### Task 9: Prompt caching ✅ — `caching/request_builder.py`, test `tests/test_caching.py`
- [x] Tool sắp xếp ổn định, breakpoint system, auto-cache messages, lint volatile
- [ ] ⬜ Đo `cache_read_input_tokens` thật trên 2 request liên tiếp (cần API key)

### Task 10: Orchestrator ✅ — `orchestrator/{agent,queue,workflow,worker}.py`
- [x] `AgentRunner` manual loop + pause/resume
- [x] `JobQueue` SKIP LOCKED + retry backoff (test tích hợp `tests/test_queue_db.py`)
- [x] `Workflow` DAG, `video_pipeline`, `social_post`

### Task 11: Agent ứng dụng ⬜ (tuỳ biến sau)
- [x] Khung `agents/video.py`, `agents/social.py` (renderer + publisher dry-run)
- [x] Renderer thật: `RemotionRenderer` (skill tiktok-video, `HARNESS_RENDERER=remotion`) — video mẫu `lai_xe_mua_mua.mp4`
- [ ] ⬜ Chạy `video_pipeline` đầy đủ với agent thật (cần API key) để kiểm tra `items` do scriptwriter sinh ra
- [ ] ⬜ Adapter đăng bài: Facebook Page, TikTok, YouTube, X — implement `Publisher`
- [ ] ⬜ UI/Telegram bot duyệt `approvals`
- [ ] ⬜ Lịch đăng: job `publish_scheduled` chạy theo `run_after`
