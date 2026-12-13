import os
import tempfile
from pathlib import Path

_KEY = "GEMINI_API_KEY"
_COMMENT = "# Key from https://aistudio.google.com/apikey. Leave billing off."


def _config_dir() -> Path:
    root = Path(os.environ.get("XDG_CONFIG_HOME", ""))
    base = root if root.is_absolute() else Path.home() / ".config"
    return base / "sonorg"


def config_path() -> Path:
    return _config_dir() / "env"


def _load_file(path: Path) -> None:
    if not path.is_file():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        key, value = stripped.split("=", 1)
        if key.strip() == _KEY:
            os.environ.setdefault(_KEY, value.strip().strip("'\""))


def load_env() -> None:
    """Load the user config, then a .env in the current directory. Existing variables win."""
    _load_file(config_path())
    _load_file(Path.cwd() / ".env")


def key_is_set() -> bool:
    return bool(os.environ.get(_KEY, "").strip())


def save_api_key(value: str) -> None:
    """Write GEMINI_API_KEY into the user config and this process."""
    key = value.strip()
    if not key or any(char.isspace() for char in key) or "\x00" in key:
        raise ValueError("Paste the key from Google AI Studio.")
    if len(key) > 256:
        raise ValueError("That does not look like an API key.")
    directory = _config_dir()
    directory.mkdir(parents=True, exist_ok=True)
    os.chmod(directory, 0o700)
    path = config_path()
    lines = path.read_text(encoding="utf-8").splitlines() if path.is_file() else []
    updated: list[str] = []
    replaced = False
    for line in lines:
        stripped = line.strip()
        name = stripped.split("=", 1)[0].strip() if "=" in stripped else ""
        if name == _KEY:
            if not replaced:
                updated.append(f"{_KEY}={key}")
                replaced = True
            continue
        updated.append(line)
    if not replaced:
        if not updated:
            updated.append(_COMMENT)
        elif updated[-1] != "":
            updated.append("")
        updated.append(f"{_KEY}={key}")
    text = "\n".join(updated).rstrip() + "\n"
    descriptor, name = tempfile.mkstemp(prefix=".env-", dir=path.parent)
    temporary = Path(name)
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8") as handle:
            handle.write(text)
            handle.flush()
            os.fsync(handle.fileno())
        os.chmod(temporary, 0o600)
        os.replace(temporary, path)
    except Exception:
        temporary.unlink(missing_ok=True)
        raise
    os.chmod(path, 0o600)
    os.environ[_KEY] = key
