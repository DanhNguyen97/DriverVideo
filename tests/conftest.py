import os
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)  # prompts/ and migrations/ are relative to the project root

# Tests wipe their database: point them at <db>_test, never the real one.
_BASE_URL = os.environ.get("HARNESS_DATABASE_URL", "postgresql://harness:harness@localhost:5432/harness")
_TEST_DB = _BASE_URL.rsplit("/", 1)[1] + "_test"
os.environ["HARNESS_DATABASE_URL"] = _BASE_URL.rsplit("/", 1)[0] + "/" + _TEST_DB
os.environ["HARNESS_BRAND"] = "DriverVideo"
os.environ["HARNESS_EMBEDDER"] = "hash"  # tests stay fast and offline
# The real .env may load a brand pack; tests start brand-neutral (test_brand.py sets its own).
os.environ["HARNESS_BRAND_PACK_DIR"] = ""
os.environ["HARNESS_BRAND_HOTLINE"] = ""
os.environ["HARNESS_BRAND_NO_EMOJI"] = "false"
os.environ["HARNESS_BRAND_MODULE"] = ""  # renderer follows the module; tests start with none


def _ensure_test_db() -> None:
    import psycopg
    with psycopg.connect(_BASE_URL, autocommit=True) as conn:
        if not conn.execute("SELECT 1 FROM pg_database WHERE datname=%s", (_TEST_DB,)).fetchone():
            conn.execute(f'CREATE DATABASE "{_TEST_DB}"')


@pytest.fixture
async def pool():
    """Real Postgres (docker compose). Skips if unreachable. Each test gets a clean schema."""
    from harness import db
    try:
        _ensure_test_db()
        p = await db.get_pool()
        async with p.connection() as conn:
            await conn.execute("DROP SCHEMA public CASCADE; CREATE SCHEMA public;")
        await db.migrate()
    except Exception as exc:  # pragma: no cover
        await db.close_pool()
        pytest.skip(f"postgres unavailable: {exc}")
    yield p
    await db.close_pool()
