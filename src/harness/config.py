from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="HARNESS_", env_file=".env", extra="ignore")

    database_url: str = "postgresql://harness:harness@localhost:5432/harness"
    model: str = "claude-opus-5-5"
    effort: str = "high"  # low | medium | high | xhigh | max (Opus 5.5 default is medium)
    max_tokens: int = 16000
    enable_fallbacks: bool = True
    max_turns: int = 20
    max_total_tokens: int = 400_000
    embedding_dim: int = 1024
    embedder: str = "hash"                  # hash (dev: shared words only) | bge-m3 (BAAI/bge-m3, local, multilingual)
    embedder_model: str = "BAAI/bge-m3"     # Hugging Face id for the bge-m3 embedder
    brand: str = "DriverVideo"
    # brand pack (brand.py): a skill folder with reference/brand-facts.md + brand-therapy.md
    brand_pack_dir: str = ""                # e.g. /brand (mounted .claude/skills/an-khang-tiktok)
    brand_hotline: str = ""                 # required in every video and post when set
    brand_no_emoji: bool = False            # forbid emoji in video scripts
    # video rendering (agents/video.py)
    renderer: str = "storyboard"            # storyboard | remotion
    tiktok_skill_dir: str = "/skill"        # tiktok-video skill (Remotion engine + make.py)
    video_projects_dir: str = "/projects"
    video_voice: str = "vi-VN-HoaiMyNeural"
    video_music_mood: str = "chill"         # chill | tech | emotional | upbeat | mystery
    # brand module: picks the renderer. "ankhang" -> An Khang 3D; empty/other -> remotion (Chữ động)
    brand_module: str = ""
    prompts_dir: str = "prompts"
    migrations_dir: str = "migrations"


settings = Settings()
