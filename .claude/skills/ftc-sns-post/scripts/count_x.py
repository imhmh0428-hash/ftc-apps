#!/usr/bin/env python3
"""Count an X (Twitter) post the way X does: limit 280.

- Latin and most symbols count 1; Japanese, full-width and emoji count 2.
- Any URL counts 23, however long it is.

Usage:
  count_x.py "本文"            # count one post
  count_x.py --file post.md    # count each > quote block in a markdown file
"""
import re
import sys

LIMIT = 280
URL_RE = re.compile(r"https?://\S+")
# Code point ranges X weights as 1 (from twitter-text's config v3).
LIGHT = [(0, 4351), (8192, 8205), (8208, 8223), (8242, 8247)]


def weight(ch: str) -> int:
    cp = ord(ch)
    if 0xFE00 <= cp <= 0xFE0F or cp == 0x200D:  # emoji variation selectors / joiners
        return 0
    return 1 if any(a <= cp <= b for a, b in LIGHT) else 2


def count(text: str) -> int:
    text = text.strip()
    urls = URL_RE.findall(text)
    rest = URL_RE.sub("", text)
    return 23 * len(urls) + sum(weight(c) for c in rest)


def blocks(md: str):
    cur = []
    for line in md.splitlines():
        if line.startswith(">"):
            cur.append(line[1:].lstrip() if len(line) > 1 else "")
        elif cur:
            yield "\n".join(cur)
            cur = []
    if cur:
        yield "\n".join(cur)


def report(i, text):
    n = count(text)
    mark = "OK" if n <= LIMIT else f"OVER by {n - LIMIT}"
    first = text.strip().splitlines()[0][:30] if text.strip() else ""
    print(f"[{i}] {n}/{LIMIT} (全角換算 {n / 2:.0f}/140) {mark}  {first}")
    return n <= LIMIT


def main(argv):
    if len(argv) >= 3 and argv[1] == "--file":
        with open(argv[2], encoding="utf-8") as f:
            posts = list(blocks(f.read()))
    elif len(argv) >= 2:
        posts = [" ".join(argv[1:])]
    else:
        posts = [sys.stdin.read()]
    ok = all([report(i + 1, p) for i, p in enumerate(posts)])
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
