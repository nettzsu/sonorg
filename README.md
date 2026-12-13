# sonorg

[![Python 3.12+](https://img.shields.io/badge/python-3.12%2B-blue?logo=python&logoColor=white)](https://www.python.org/downloads/)
[![Nix flake](https://img.shields.io/badge/nix-flake-white?logo=nixos&logoColor=white)](https://github.com/nettzsu/nix-ml-templates)
[![License: MIT](https://img.shields.io/badge/license-MIT-red)](LICENSE)

> Sound in, org out.

An experimental end-to-end AI application for converting audio and YouTube videos into structured org-mode notes.

It uses existing captions when available, falls back to local Whisper transcription, and generates notes using the Gemini API.

## Project Scope

sonorg serves as a playground for ML inference, API design, and reproducible deployment with Nix.

It is also a reference implementation of the `ml-service` [Nix flake template](https://github.com/nettzsu/nix-ml-templates),
integrating local model inference, external AI APIs, a Python backend, and a lightweight web interface.

## Run with Nix

On Linux (x86_64 or aarch64) with Nix flakes enabled, run sonorg directly from GitHub without cloning the repository:

```bash
nix run github:nettzsu/sonorg -- serve
```

Open http://127.0.0.1:8000 on the same machine and save your [Gemini API key](https://aistudio.google.com/apikey).
Sonorg stores it in `~/.config/sonorg/env` (or `$XDG_CONFIG_HOME/sonorg/env`) and reuses it across working directories.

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

Start the app with `sonorg serve` and paste your Gemini API key at http://127.0.0.1:8000.
You can also set `GEMINI_API_KEY` in the environment. At startup, environment variables take precedence over the user config, followed by `.env` in the working directory.

Install FFmpeg separately and make sure `ffmpeg` and `ffprobe` are on `PATH` for yt-dlp post-processing.
The Python dependencies include yt-dlp and its Deno runtime.

## Run with Docker

Copy `.env.example` to `.env` and set `GEMINI_API_KEY`. The key dialog only accepts
local connections, so pass the key to the container at runtime with `--env-file`.
The build uses `uv.lock` and excludes `.env` from the build context.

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

## Development

From the repository root, enter the Nix development shell and run the tests:

```bash
nix develop  # or: direnv allow
pytest
```

Start the local server with `sonorg serve` inside the shell, or run `nix run . -- serve` from the repository root without entering the shell.
