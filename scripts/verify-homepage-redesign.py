#!/usr/bin/env python3
"""첫 화면 계약: 대표 문제 표와 글 찾기가 실제 글과 맞는지 본다. 빌드한 뒤에 실행한다."""

from html import unescape
from pathlib import Path
from urllib.parse import unquote
import re

ROOT = Path(__file__).resolve().parents[1]
HOME = ROOT / "dist/index.html"
FEATURED_CONTENT = ROOT / "src/content/blog/가면사배2-시리즈-13-증권-거래소.mdx"


def check(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def main() -> None:
    check(HOME.exists(), "dist is required; run npm run build first")
    home = HOME.read_text(encoding="utf-8")
    published = {path.parent.name for path in (ROOT / "dist/blog").glob("*/index.html") if not path.parent.name.isdigit()}

    problems = re.findall(r'<article class="ts">(.*?)</article>', home, re.S)
    check(bool(problems), "homepage has no fixed-problem rows")
    for problem in problems:
        link = re.search(r'href="/blog/([^"]+)/"', problem)
        check(link is not None and unquote(unescape(link[1])) in published, "a fixed-problem row does not link to a published post")
        check(re.search(r'class="g">\s*<\w', problem) is not None, f"fixed-problem row has no figure: {link[1]}")

    finder = home.split("<post-finder", 1)[1].split("</post-finder>", 1)[0]
    listed = {unquote(unescape(slug)) for slug in re.findall(r'href="/blog/([^"/?#]+)/"', finder)}
    check(listed == published, f"finder and published posts differ: {sorted(listed ^ published)[:5]}")
    counts = {kind: int(count) for kind, count in re.findall(r'data-kind="(\w+)" aria-pressed="\w+">[^<]*<b>(\d+)</b>', finder)}
    total = counts.pop("all")
    check(total == len(published) == sum(counts.values()), f"kind counts do not add up: {counts}, all={total}")

    check("증권 거래소을" not in FEATURED_CONTENT.read_text(encoding="utf-8"), "featured post description contains the grammar typo '증권 거래소을'")
    print("homepage redesign contract: PASS")


if __name__ == "__main__":
    main()
