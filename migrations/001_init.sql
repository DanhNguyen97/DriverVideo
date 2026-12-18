-- 001_init: schema for all 10 harness layers
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 02 system prompt: versioned prompts
CREATE TABLE prompts (
    id          BIGSERIAL PRIMARY KEY,
    name        TEXT NOT NULL,
    version     INT  NOT NULL,
    body        TEXT NOT NULL,
    sha256      TEXT NOT NULL,
    active      BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (name, version)
);
CREATE INDEX prompts_active_idx ON prompts (name) WHERE active;

-- agent definitions (prompt + tools + overrides)
CREATE TABLE agents (
    name        TEXT PRIMARY KEY,
    prompt_name TEXT NOT NULL,
    model       TEXT,
    effort      TEXT,
    tools       TEXT[] NOT NULL DEFAULT '{}',
    config      JSONB NOT NULL DEFAULT '{}',
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10 orchestrator: a single agent run (resumable)
CREATE TABLE runs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agent           TEXT NOT NULL,
    parent_run_id   UUID REFERENCES runs(id),
    workflow_run_id UUID,
    status          TEXT NOT NULL DEFAULT 'running'
                    CHECK (status IN ('running','awaiting_approval','succeeded','failed','refused')),
    input           JSONB NOT NULL,
    output          JSONB,
    state           JSONB NOT NULL DEFAULT '{}',   -- messages, tainted flag, usage
    error           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at     TIMESTAMPTZ
);
CREATE INDEX runs_status_idx ON runs (status);

-- 03 log/trace
CREATE TABLE trace_events (
    id              BIGSERIAL PRIMARY KEY,
    run_id          UUID,
    span_id         UUID NOT NULL,
    parent_span_id  UUID,
    kind            TEXT NOT NULL,  -- model | tool | guardrail | injection | permission | step
    name            TEXT NOT NULL,
    status          TEXT NOT NULL DEFAULT 'ok',
    data            JSONB NOT NULL DEFAULT '{}',
    input_tokens    INT,
    output_tokens   INT,
    cache_read_tokens   INT,
    cache_write_tokens  INT,
    latency_ms      INT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX trace_events_run_idx ON trace_events (run_id, created_at);

-- 04 RAG (dimension must match HARNESS_EMBEDDING_DIM)
CREATE TABLE documents (
    id          BIGSERIAL PRIMARY KEY,
    source      TEXT NOT NULL,
    chunk_index INT  NOT NULL,
    content     TEXT NOT NULL,
    metadata    JSONB NOT NULL DEFAULT '{}',
    embedding   vector(1024) NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (source, chunk_index)
);
CREATE INDEX documents_embedding_idx ON documents USING hnsw (embedding vector_cosine_ops);

-- 06 permissions
CREATE TABLE tool_permissions (
    id          BIGSERIAL PRIMARY KEY,
    agent       TEXT NOT NULL DEFAULT '*',
    tool_glob   TEXT NOT NULL,
    decision    TEXT NOT NULL CHECK (decision IN ('allow','ask','deny')),
    priority    INT  NOT NULL DEFAULT 0,
    note        TEXT
);

CREATE TABLE approvals (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id      UUID NOT NULL REFERENCES runs(id),
    tool_use_id TEXT NOT NULL,
    tool        TEXT NOT NULL,
    input       JSONB NOT NULL,
    reason      TEXT,
    status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','denied')),
    decided_by  TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    decided_at  TIMESTAMPTZ,
    UNIQUE (run_id, tool_use_id)
);
CREATE INDEX approvals_pending_idx ON approvals (created_at) WHERE status = 'pending';

-- 10 orchestrator: job queue (FOR UPDATE SKIP LOCKED)
CREATE TABLE jobs (
    id          BIGSERIAL PRIMARY KEY,
    kind        TEXT NOT NULL,
    payload     JSONB NOT NULL DEFAULT '{}',
    status      TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','done','failed')),
    attempts    INT  NOT NULL DEFAULT 0,
    max_attempts INT NOT NULL DEFAULT 3,
    run_after   TIMESTAMPTZ NOT NULL DEFAULT now(),
    locked_at   TIMESTAMPTZ,
    last_error  TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX jobs_ready_idx ON jobs (run_after) WHERE status = 'queued';

CREATE TABLE workflow_runs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow    TEXT NOT NULL,
    input       JSONB NOT NULL,
    steps       JSONB NOT NULL DEFAULT '{}',  -- step name -> {status, output, run_id}
    status      TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running','succeeded','failed')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at TIMESTAMPTZ
);

-- domain: video agent
CREATE TABLE video_projects (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    brief       TEXT NOT NULL,
    script      JSONB,
    assets      JSONB NOT NULL DEFAULT '{}',
    output_path TEXT,
    workflow_run_id UUID,
    status      TEXT NOT NULL DEFAULT 'draft',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- domain: auto-posting agent
CREATE TABLE social_posts (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    platform     TEXT NOT NULL,
    content      TEXT NOT NULL,
    media_path   TEXT,
    status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','scheduled','published','failed')),
    scheduled_at TIMESTAMPTZ,
    external_id  TEXT,
    run_id       UUID,
    workflow_run_id UUID,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
