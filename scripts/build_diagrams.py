"""Collect every Mermaid block from docs/*.md into docs/diagrams.html.
Usage: python scripts/build_diagrams.py . https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js docs/diagrams.html
"""
import html
import pathlib
import re
import sys

root = pathlib.Path(sys.argv[1])
mermaid_src = sys.argv[2]  # CDN URL for the deliverable, local path for testing
out = pathlib.Path(sys.argv[3])

sections = []
for md in sorted((root / "docs").glob("*.md")):
    text = md.read_text(encoding="utf-8")
    title = text.splitlines()[0].lstrip("# ").strip()
    heading = title
    pos = 0
    for m in re.finditer(r"^(#{2,3} [^\n]+)$|```mermaid\n(.*?)```", text, flags=re.M | re.S):
        if m.group(1):
            heading = m.group(1).lstrip("# ").strip()
        else:
            sections.append((title, heading, m.group(2)))

cards = []
for i, (doc, heading, code) in enumerate(sections, 1):
    cards.append(
        f'<section class="card"><div class="eyebrow">{html.escape(doc)}</div>'
        f"<h2>{html.escape(heading)}</h2>"
        f'<pre class="mermaid" id="d{i}">{html.escape(code)}</pre></section>'
    )

page = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Brewmance · Diagrams · Team Cupid 2.0</title>
<style>
  :root {{ --cream:#FBF6EE; --espresso:#3B2418; --latte:#C8A27A; --rose:#C8506A; --ink:#2A1C14; }}
  * {{ box-sizing: border-box; }}
  body {{ margin:0; background:var(--cream); color:var(--ink);
         font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }}
  header {{ background:var(--espresso); color:var(--cream); padding:40px 24px 32px; }}
  header .wrap, main {{ max-width:1100px; margin:0 auto; }}
  header h1 {{ margin:0 0 6px; font-size:34px; letter-spacing:-0.02em; }}
  header p {{ margin:0; opacity:.85; }}
  header .tag {{ display:inline-block; margin-top:14px; padding:4px 10px; border:1px solid var(--latte);
                border-radius:999px; font-size:13px; color:var(--latte); }}
  main {{ padding:24px; display:grid; gap:20px; }}
  .card {{ background:#fff; border:1px solid #EADCC8; border-radius:14px; padding:20px 20px 8px; overflow-x:auto; }}
  .eyebrow {{ font-size:12px; text-transform:uppercase; letter-spacing:.08em; color:var(--rose); font-weight:600; }}
  h2 {{ margin:4px 0 12px; font-size:20px; color:var(--espresso); }}
  pre.mermaid {{ background:transparent; margin:0; display:flex; justify-content:center; }}
  footer {{ text-align:center; padding:24px; font-size:13px; opacity:.7; }}
</style>
</head>
<body>
<header><div class="wrap">
  <h1>☕ Brewmance</h1>
  <p>AI matchmaking that sets up first dates at local coffee spots.</p>
  <span class="tag">Team Cupid 2.0 · Banao Express · system diagrams</span>
</div></header>
<main>
{chr(10).join(cards)}
</main>
<footer>Generated from the Mermaid blocks in docs/*.md</footer>
<script src="{mermaid_src}"></script>
<script>
  mermaid.initialize({{ startOnLoad: true, securityLevel: "loose", theme: "base",
    themeVariables: {{ primaryColor: "#F3E6D3", primaryBorderColor: "#3B2418", primaryTextColor: "#2A1C14",
                       lineColor: "#3B2418", secondaryColor: "#FBEFF2", tertiaryColor: "#FBF6EE",
                       fontFamily: "ui-sans-serif, system-ui, sans-serif" }} }});
</script>
</body>
</html>
"""
out.write_text(page, encoding="utf-8")
print(f"{len(sections)} diagrams -> {out}")
