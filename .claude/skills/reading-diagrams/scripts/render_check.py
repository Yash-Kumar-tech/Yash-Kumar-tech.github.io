#!/usr/bin/env python3
"""Build the site, then render every <svg class="dg"> of a reading page in light + dark.

usage: render_check.py <slug>          e.g. robot-learning/03-robot-rl
       render_check.py <slug> --no-build
Outputs PNG paths (view them with the Read tool). Needs Edge or Chrome installed.
"""
import glob, os, re, shutil, subprocess, sys, tempfile

slug = sys.argv[1].strip("/")
root = subprocess.check_output(["git", "rev-parse", "--show-toplevel"], text=True).strip()
os.chdir(root)

if "--no-build" not in sys.argv:
    r = subprocess.run("npx astro build", shell=True, capture_output=True, text=True)
    if r.returncode != 0 or re.search(r"\berror\b", r.stdout + r.stderr, re.I):
        print(r.stdout[-3000:], r.stderr[-3000:])
        sys.exit("astro build failed")

page = os.path.join("dist", "reading", *slug.split("/"), "index.html")
html = open(page, encoding="utf8").read()
svgs = re.findall(r'<svg class="dg".*?</svg>', html, flags=re.S)
css = "".join(f"<style>{open(c, encoding='utf8').read()}</style>" for c in glob.glob("dist/_astro/*.css"))
if not svgs:
    sys.exit("no <svg class=\"dg\"> found in " + page)

cands = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    shutil.which("google-chrome") or "", shutil.which("chromium") or "", shutil.which("microsoft-edge") or "",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
]
browser = next((c for c in cands if c and os.path.exists(c)), None)
if not browser:
    sys.exit("no Edge/Chrome found")

out = tempfile.mkdtemp(prefix="dg_render_")
for i, svg in enumerate(svgs):
    m = re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', svg)
    w, h = float(m.group(1)), float(m.group(2))
    width = 960
    height = int(width * h / w) + 50
    for mode in ("light", "dark"):
        f = os.path.join(out, f"fig{i}_{mode}.html")
        bg = "#111010" if mode == "dark" else "#ffffff"
        open(f, "w", encoding="utf8").write(
            f'<html class="{"dark" if mode == "dark" else ""}"><head>{css}</head>'
            f'<body style="margin:0;padding:20px;background:{bg}"><div style="width:{width}px">{svg}</div></body></html>')
        png = f[:-5] + ".png"
        subprocess.run([browser, "--headless", "--disable-gpu", "--force-device-scale-factor=1.3",
                        f"--window-size={width + 40},{height}", f"--screenshot={png}", "file:///" + f.replace("\\", "/")],
                       capture_output=True)
        print(png)
