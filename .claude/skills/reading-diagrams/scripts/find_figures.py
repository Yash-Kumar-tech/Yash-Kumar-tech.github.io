#!/usr/bin/env python3
"""List figure TODOs (and their spec comments) in a reading-note MDX file.

usage: find_figures.py <file.mdx>
"""
import re, sys

path = sys.argv[1]
text = open(path, encoding="utf8").read().replace("\r\n", "\n")
lines = text.split("\n")

def line_of(pos):
    return text.count("\n", 0, pos) + 1

order = re.search(r"^\s*order:\s*(\d+)", text, re.M)
chapter = order.group(1) if order else "?"
used = [m.group(1) for m in re.finditer(r'<Figure[^>]*number="([\d.]+)"', text)]
nxt = 1 + max([int(u.split(".")[-1]) for u in used if "." in u] or [0])

print(f"{path}\nchapter (series order): {chapter}   existing figures: {used or 'none'}   next number: {chapter}.{nxt}\n")

pat = re.compile(r"\{/\*\s*TODO[^\n]*?\*/\}[ \t]*\n(\{/\*\n.*?\*/\}[ \t]*\n)?", re.S)
n = 0
for m in pat.finditer(text):
    todo = re.match(r"\{/\*\s*(TODO.*?)\s*\*/\}", m.group(0), re.S).group(1)
    is_fig = re.search(r"fig|diagram|image|illustrat|plot", todo, re.I)
    n += 1
    print(f"--- #{n}  line {line_of(m.start())}  {'FIGURE' if is_fig else 'NON-FIGURE (leave alone, report)'}")
    print("TODO:", todo)
    if m.group(1):
        print("SPEC:\n" + m.group(1).strip())
    ctx_start = m.end()
    nxt_lines = text[ctx_start:ctx_start + 400].split("\n")[:3]
    print("NEXT PROSE:", " ".join(l.strip() for l in nxt_lines)[:300], "\n")
if n == 0:
    print("No TODO markers found.")
