# One image for the harness worker AND video rendering:
# Python (harness) + Node (Remotion) + headless-Chrome libs + fonts with Vietnamese and emoji,
# g++ (from the node image) + ffmpeg for the An Khang 3D plates.
FROM node:22-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 python3-venv python3-pip \
      libnss3 libdbus-1-3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libgbm1 \
      libasound2 libxrandr2 libxkbcommon0 libxfixes3 libxcomposite1 libxdamage1 \
      libpango-1.0-0 libcairo2 libxshmfence1 \
      fonts-noto-core fonts-noto-color-emoji fontconfig \
      ffmpeg \
    && rm -rf /var/lib/apt/lists/*
RUN python3 -m venv /opt/venv
ENV PATH=/opt/venv/bin:$PATH \
    XDG_DATA_HOME=/data TIKTOK_VIDEO_PROJECTS=/projects TIKTOK_VIDEO_GL=swangle \
    HF_HOME=/data/hf
WORKDIR /app
COPY pyproject.toml ./
COPY src ./src
# CPU-only torch first, so sentence-transformers doesn't pull the CUDA build
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu --extra-index-url https://pypi.org/simple
RUN pip install --no-cache-dir -e ".[dev]"
COPY . .
CMD ["harness", "worker"]
