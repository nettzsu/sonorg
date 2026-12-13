FROM python:3.12-slim AS builder

WORKDIR /app
RUN python -m pip install --no-cache-dir uv==0.13.10
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project --no-cache

COPY README.md ./
COPY src ./src
RUN uv sync --locked --no-dev --no-editable --no-cache

FROM python:3.12-slim

ENV PATH="/app/.venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HF_HOME=/models

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --uid 10001 app \
    && mkdir /models \
    && chown app:app /models

WORKDIR /app
COPY --from=builder /app/.venv /app/.venv

USER 10001
EXPOSE 8000
CMD ["sonorg", "serve", "--host", "0.0.0.0", "--port", "8000"]
