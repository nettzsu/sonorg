from pathlib import Path

_HERE = Path(__file__).parent
_CSS = "/*__SONORG_CSS__*/"
_JS = "/*__SONORG_JS__*/"


def _read(name: str) -> str:
    return (_HERE / name).read_text(encoding="utf-8")


def _page() -> str:
    html = _read("page.html")
    if html.count(_CSS) != 1 or html.count(_JS) != 1:
        raise RuntimeError("page.html is missing a style or script marker")
    return html.replace(_CSS, _read("page.css").strip("\n")).replace(
        _JS, _read("page.js").strip("\n")
    )


PAGE = _page()
