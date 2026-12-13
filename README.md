# sonorg

[![Python 3.12+](https://img.shields.io/badge/python-3.12%2B-blue?logo=python&logoColor=white)](https://www.python.org/downloads/)
[![Nix flake](https://img.shields.io/badge/nix-flake-white?logo=nixos&logoColor=white)](https://github.com/nettzsu/nix-ml-templates)
[![License: MIT](https://img.shields.io/badge/license-MIT-red)](LICENSE)

> Sound in, org out.

sonorg is a self-hosted application that converts YouTube videos and local audio files into structured org-mode notes.

It uses existing captions when available, falls back to local Whisper transcription, and generates notes using the Gemini API.

## Project Scope

sonorg is a reference implementation of the `ml-service` [Nix flake template](https://github.com/nettzsu/nix-ml-templates).
It demonstrates the integration of local model inference, external AI APIs, a Python backend,
and a lightweight web interface within a reproducible development environment.

## Run with Nix

```bash
nix develop          # or: direnv allow
cp .env.example .env # put GEMINI_API_KEY in .env; that call writes the notes
sonorg serve
```

Open http://127.0.0.1:8000. `nix run . -- serve` does the same outside the shell.

## Run with Python

Requires Python 3.12 or newer. Create and activate a virtual environment, then install sonorg:

```bash
python -m venv .venv
# macOS/Linux:
source .venv/bin/activate
# Windows PowerShell:
# .venv\Scripts\Activate.ps1
python -m pip install .
```

Copy `.env.example` to `.env`, add your `GEMINI_API_KEY`, then start the app:

```bash
cp .env.example .env
sonorg serve
```

On Windows, copy `.env.example` to `.env` using File Explorer or PowerShell.
Install FFmpeg separately and make sure `ffmpeg` and `ffprobe` are on `PATH` for yt-dlp post-processing.
The Python dependencies include yt-dlp and its Deno runtime.

## Run with Docker

Install Docker, copy `.env.example` to `.env`, and add your `GEMINI_API_KEY`. Build and start the app:

```bash
docker build -t sonorg .
docker run --rm \
  -p 127.0.0.1:8000:8000 \
  --env-file .env \
  -v sonorg-models:/models \
  sonorg
```

Open <http://127.0.0.1:8000>. The image includes FFmpeg and the Python dependencies.
The named volume keeps Whisper's downloaded model between container runs.
The server has no authentication; keep the port bound to localhost unless you add access controls.
