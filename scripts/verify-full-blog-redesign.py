#!/usr/bin/env python3
"""빌드한 블로그 전체의 계약: 제목 단계, 다이어그램 원문, 안쪽 링크와 그림, 공통 틀."""

from __future__ import annotations

from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
import re

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"


def check(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


class PageInspector(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.page_h1 = 0
        self.article_headings: list[int] = []
        self.links: list[str] = []
        self.images: list[str] = []
        self.ids: set[str] = set()
        self.current = 0
        self.in_article = False
        self.in_mermaid = False
        self.mermaid_child_tags = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        classes = (values.get("class") or "").split()
        if values.get("id"):
            self.ids.add(values["id"] or "")
        if values.get("aria-current"):
            self.current += 1
        if tag == "article" and "post" in classes:
            self.in_article = True
        if re.fullmatch(r"h[1-6]", tag):
            self.page_h1 += tag == "h1"
            if self.in_article:
                self.article_headings.append(int(tag[1]))
        if tag == "a" and values.get("href"):
            self.links.append(values["href"] or "")
        if tag == "img" and values.get("src"):
            self.images.append(values["src"] or "")
        if tag == "pre" and "mermaid" in classes:
            self.in_mermaid = True
        elif self.in_mermaid:
            self.mermaid_child_tags += 1

    def handle_endtag(self, tag: str) -> None:
        if tag == "pre":
            self.in_mermaid = False
        if tag == "article":
            self.in_article = False


def inspect(page: Path) -> PageInspector:
    inspector = PageInspector()
    inspector.feed(page.read_text(encoding="utf-8"))
    return inspector


def built_file(path: str) -> Path:
    target = DIST / unquote(path).lstrip("/")
    return target / "index.html" if target.is_dir() else target


def verify_pages(pages: dict[Path, PageInspector]) -> None:
    for page, seen in pages.items():
        name = page.relative_to(DIST)
        check(seen.page_h1 == 1, f"{name} must contain exactly one h1")
        check(not seen.mermaid_child_tags, f"{name} contains unescaped HTML inside Mermaid source")
        check("main" in seen.ids, f"{name} has no skip-link target")
        check(seen.current > 0, f"{name} does not mark the current site")
        for image in seen.images:
            if not urlsplit(image).netloc and not image.startswith("data:"):
                check(built_file(urlsplit(image).path).is_file(), f"{name} has a broken image: {image}")


def verify_frame_links(pages: dict[Path, PageInspector]) -> None:
    """머리글·목차·목록의 링크. 글 본문의 옛 링크는 주인의 글이라 여기서 막지 않는다."""
    for page, seen in pages.items():
        if seen.article_headings:
            continue
        for link in seen.links:
            url = urlsplit(link)
            if url.netloc or url.scheme or not url.path:
                continue
            target = built_file(url.path)
            check(target.is_file(), f"{page.relative_to(DIST)} has a broken link: {link}")
            if url.fragment and target in pages:
                check(unquote(url.fragment) in pages[target].ids, f"{page.relative_to(DIST)} links to a missing section: {link}")


def verify_articles(pages: dict[Path, PageInspector]) -> None:
    articles = [page for page, seen in pages.items() if seen.article_headings]
    check(bool(articles), "no built article routes found")
    sample = pages[DIST / "blog/go-2021-09-29-go-base-4/index.html"]
    check(sample.article_headings[:5] == [1, 2, 3, 3, 3], f"body heading hierarchy was flattened: {sample.article_headings[:5]}")
    css = "".join(path.read_text(encoding="utf-8") for path in (DIST / "_astro").glob("*.css"))
    check(re.search(r"\.post\{[^}]*overflow-wrap:anywhere", css) is not None, "compiled article CSS is missing overflow-wrap:anywhere")
    html = articles[0].read_text(encoding="utf-8")
    check("style-src 'self' 'unsafe-inline' https://giscus.app" in html, "missing Giscus stylesheet CSP allowance")
    check('id="comments"' in html, "article has no comments section")


def verify_supporting_pages() -> None:
    config = (ROOT / "astro.config.mjs").read_text(encoding="utf-8")
    check("'/about': '/resume/'" not in config, "about must be an indexable page, not an Astro redirect")
    check("백엔드 엔지니어" in (DIST / "about/index.html").read_text(encoding="utf-8"), "about page has no professional identity")
    check("찾지 못했습니다." in (DIST / "404.html").read_text(encoding="utf-8"), "404 page does not state the outcome")


if __name__ == "__main__":
    check(DIST.exists(), "dist is required; run npm run build before verify:release")
    built = {page: inspect(page) for page in sorted(DIST.rglob("*.html")) if "<main" in page.read_text(encoding="utf-8")}
    verify_pages(built)
    verify_frame_links(built)
    verify_articles(built)
    verify_supporting_pages()
    print("full blog redesign contract: PASS")
