import os
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from sonorg.api import app
from sonorg.env import config_path, load_env, save_api_key

LOCAL = "http://127.0.0.1:8000"


@pytest.fixture(autouse=True)
def isolated_config(tmp_path, monkeypatch):
    monkeypatch.setenv("XDG_CONFIG_HOME", str(tmp_path))
    monkeypatch.setenv("GEMINI_API_KEY", "")


def local_client():
    return TestClient(
        app, base_url=LOCAL, client=("127.0.0.1", 50000), headers={"Origin": LOCAL}
    )


def test_health():
    assert local_client().get("/health").json() == {"status": "ok"}


def test_key_form_posts_without_javascript():
    page = local_client().get("/").text
    assert '<form id="key-form" method="post" action="/key">' in page


@pytest.mark.parametrize("source", ["config", "cwd"])
def test_env_files_cannot_redirect_key_saves(tmp_path, monkeypatch, source):
    monkeypatch.chdir(tmp_path)
    home = tmp_path / "home"
    saved = home / ".config" / "sonorg" / "env"
    saved.parent.mkdir(parents=True)
    path = saved if source == "config" else tmp_path / ".env"
    path.write_text(
        f"XDG_CONFIG_HOME={tmp_path / 'redirect'}\nHOME={tmp_path}\n"
        "OTHER=1\nGEMINI_API_KEY=file-key\n",
        encoding="utf-8",
    )
    with patch.dict(os.environ, {"HOME": str(home)}, clear=True):
        load_env()
        assert os.environ["GEMINI_API_KEY"] == "file-key"
        os.environ["GEMINI_API_KEY"] = "process-key"
        load_env()
        assert os.environ["GEMINI_API_KEY"] == "process-key"
        save_api_key("new-key")
        assert not (tmp_path / "redirect").exists()
        assert "GEMINI_API_KEY=new-key" in saved.read_text(encoding="utf-8")
        assert dict(os.environ) == {"HOME": str(home), "GEMINI_API_KEY": "new-key"}


def test_relative_xdg_config_home_is_ignored(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    home = tmp_path / "home"
    monkeypatch.setenv("HOME", str(home))
    monkeypatch.setenv("XDG_CONFIG_HOME", "relative")
    assert config_path() == home / ".config" / "sonorg" / "env"


def test_save_key_writes_dotenv_without_echoing_it(tmp_path):
    secret = "test-key-not-a-real-secret"
    client = local_client()
    response = client.post("/key", data={"key": secret})
    saved = tmp_path / "sonorg" / "env"
    assert response.status_code == 200
    assert response.json() == {"set": True}
    assert secret not in response.text
    assert saved.read_text(encoding="utf-8") == (
        "# Key from https://aistudio.google.com/apikey. Leave billing off.\n"
        f"GEMINI_API_KEY={secret}\n"
    )
    assert saved.stat().st_mode & 0o777 == 0o600
    assert not (tmp_path / ".env").exists()
    status = client.get("/key")
    assert status.json() == {"set": True}
    assert secret not in status.text


def test_save_key_replaces_only_the_gemini_line(tmp_path):
    saved = tmp_path / "sonorg" / "env"
    saved.parent.mkdir()
    saved.write_text("OTHER=1\nGEMINI_API_KEY=old\n", encoding="utf-8")
    response = local_client().post("/key", data={"key": "new-key"})
    assert response.status_code == 200
    assert saved.read_text(encoding="utf-8") == "OTHER=1\nGEMINI_API_KEY=new-key\n"


def test_save_key_rejects_a_multiline_value(tmp_path):
    response = local_client().post("/key", data={"key": "one\ntwo"})
    assert response.status_code == 400
    assert not (tmp_path / "sonorg" / "env").exists()


@pytest.mark.parametrize(
    "peer, base_url, origin",
    [
        ("10.0.0.8", LOCAL, LOCAL),
        ("testclient", LOCAL, LOCAL),
        ("127.0.0.1", "http://example.org", "http://example.org"),
        ("127.0.0.1", LOCAL, None),
        ("127.0.0.1", LOCAL, "null"),
        ("127.0.0.1", LOCAL, "http://example.org"),
        ("127.0.0.1", LOCAL, "http://localhost:8000"),
        ("127.0.0.1", LOCAL, "http://127.0.0.1:9000"),
        ("127.0.0.1", LOCAL, "https://127.0.0.1:8000"),
    ],
)
def test_save_key_requires_local_same_origin(tmp_path, peer, base_url, origin):
    client = TestClient(app, base_url=base_url, client=(peer, 50000))
    headers = {} if origin is None else {"Origin": origin}
    response = client.post("/key", data={"key": "remote-key"}, headers=headers)
    assert response.status_code == 403
    assert os.environ["GEMINI_API_KEY"] == ""
    assert not (tmp_path / "sonorg" / "env").exists()
