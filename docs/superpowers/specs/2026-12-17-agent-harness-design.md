# Agent Harness — Design Spec

> Đầu ra của bước *brainstorming* (Superpowers). Plan thực thi: `docs/superpowers/plans/2026-12-17-agent-harness.md`.

## Mục tiêu

Một harness tự host, dùng chung cho nhiều agent: **video agent** (brief → kịch bản → render → đăng), **agent tự động đăng bài** (draft → duyệt → lên lịch → publish), và các agent khác sau này. Harness lo vòng lặp model ↔ tool, còn mỗi agent chỉ khai báo prompt + bộ tool + workflow.

## Quyết định chính

| Hạng mục | Chọn | Lý do |
|---|---|---|
| Ngôn ngữ | Python 3.12, async | Hệ sinh thái video/AI/MCP mạnh, SDK Anthropic + MCP chính chủ. Rust để dành cho worker render nặng nếu cần. |
| Database | PostgreSQL 16 + pgvector | Một DB cho prompt, trace, RAG, quyền, job queue (`FOR UPDATE SKIP LOCKED`). Không cần Redis/Kafka ở giai đoạn đầu. |
| Model | Anthropic Messages API, `claude-opus-5-5`, adaptive thinking, effort cấu hình được | Tự viết vòng lặp tool (manual loop) để chèn được phân quyền + duyệt tay. |
| Refusal fallback | Server-side `fallbacks: "default"` (beta) | Bật mặc định, tắt bằng `HARNESS_ENABLE_FALLBACKS=false`. |
| Embedding | Interface `Embedder`, mặc định `HashEmbedder` (chỉ cho dev) | Anthropic không có embedding API; thay bằng Voyage/khác khi lên prod. |

## 10 tầng

Mỗi tầng là một package trong `harness/src/harness/`, tầng trên chỉ phụ thuộc tầng dưới.

1. **model API** — `model/`: bọc `AsyncAnthropic`, effort, fallbacks, đọc `stop_reason` (refusal, max_tokens, tool_use).
2. **system prompt** — `prompts/`: prompt có version trong bảng `prompts`, đồng bộ từ `harness/prompts/*.md`. Biến ổn định render vào system; biến thay đổi (ngày giờ…) tách ra khối sau breakpoint cache.
3. **log · trace** — `observability/`: structlog + bảng `trace_events` (span cha/con, token, cache hit, latency) theo `run_id`.
4. **RAG** — `rag/`: chunk → embed → `documents(embedding vector)`; tìm bằng cosine `<=>`; xuất ra tool `search_knowledge`.
5. **MCP · tools** — `tools/`: registry tool nội bộ (decorator + Pydantic schema) và adapter MCP (stdio) đăng ký tool dạng `mcp__<server>__<tool>`. Mỗi tool có `risk`: `read` / `write` / `external`.
6. **phân quyền** — `permissions/`: rule `(agent, tool glob) → allow | ask | deny` trong DB, mặc định theo risk. `ask` tạo bản ghi `approvals` và tạm dừng run; duyệt xong thì run được resume.
7. **prompt injection** — `security/`: bọc dữ liệu ngoài trong `<untrusted_data>` có nonce, quét pattern injection (EN + VI). Run đã đọc output của tool `external` (MCP, web…) hoặc dữ liệu bị quét ra nghi vấn sẽ bị đánh dấu *tainted* → mọi tool không phải `read` bị nâng lên `ask`.
8. **guardrails** — `guardrails/`: pipeline kiểm tra input/output/tool-input: độ dài, PII (email, SĐT VN, thẻ), blocklist, giới hạn nền tảng (X 280 ký tự…), schema JSON; cộng ngân sách turn/token.
9. **prompt caching** — `caching/`: request builder sắp tool theo tên, serialize ổn định, đặt breakpoint sau system ổn định + auto-cache cho messages, lint các thứ làm vỡ cache (timestamp, UUID), ghi `cache_read_input_tokens`.
10. **orchestrator** — `orchestrator/`: `AgentRunner` (vòng lặp), `JobQueue` trên Postgres, `Workflow` dạng DAG bước (agent hoặc hàm Python), worker chạy job, resume sau duyệt.

## Luồng mẫu

**Video pipeline:** `research` (agent, dùng RAG) → `script` (agent viết kịch bản JSON) → `render` (hàm: lưu `video_projects`, gọi renderer) → `publish` (agent social, tool `publish_post` cần duyệt).

**Social poster:** agent nhận chủ đề → `draft_post` (write, allow) → guardrail theo nền tảng → `schedule_post` / `publish_post` (external, ask).

## Ngoài phạm vi (tuỳ biến sau)

Renderer thật (Remotion/ffmpeg), adapter API từng mạng xã hội, UI duyệt, embedding thật, multi-tenant, OpenTelemetry exporter.

## Kiểm thử

Unit test không cần API key (model giả lập). Test tích hợp chạy với Postgres trong docker-compose (queue, quyền, RAG).
