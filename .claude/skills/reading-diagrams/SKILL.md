---
name: reading-diagrams
description: Generate theme-aware (light/dark) SVG figures for reading-note MDX files in this project and wire them in. Use when a src/content/reading/**/*.mdx has `{/* TODO: Figure ... */}` markers, optionally followed by a `{/* Figure Spec ... */}` comment, or when asked to add/draw a diagram, block diagram, flow-chart or figure to a reading note.
---

# Reading-note diagrams

Turns `TODO figure + spec comment` pairs in `src/content/reading/**/*.mdx` into Astro/SVG components under
`src/components/diagrams/`, wraps them in `<Figure>`, and verifies them in light and dark.
Worked examples: `02-classical-robotics.mdx` (Figures 2.1–2.4) and `03-robot-rl.mdx` (3.1–3.3).

## Workflow

1. **Find the work.** `python .claude/skills/reading-diagrams/scripts/find_figures.py <file.mdx>`
   lists each TODO, its spec comment, line numbers, and the next free figure number
   (`<chapter>.<n>`, chapter = the file's series order). Read the surrounding prose too: it often
   describes the figure ("Figure (a) above") and uses the notation to match.
2. **Pick the tool per figure** (see `reference.md` for APIs):
   - Block diagram / flow-chart / loop → `FlowDiagram.astro` (data-only: nodes, edges, groups, labels).
     Write a thin wrapper component with the data in frontmatter (e.g. `FeedbackLoop.astro`).
   - Planar arm / geometry → reuse `PlanarArm.astro` inside a hand-written `<svg class="dg">`.
   - Anything else (nested boxes, architecture with cylinders/trapezoids) → hand-written
     `<svg class="dg">` using `Cylinder.astro`, `DiagramDefs.astro`, `Rich.astro` and the `dg-*` CSS classes.
3. **Create** `src/components/diagrams/<PascalName>.astro`. Always: unique `uid` per figure,
   `role="img"` + descriptive `aria-label` + `<title>`, `<DiagramDefs uid={uid} />`, **no hard-coded colours**.
4. **Integrate** in the MDX: add imports under the frontmatter (`../../../components/diagrams/X.astro`
   from `reading/<series>/`), replace the TODO *and* its spec comment block with
   `<Figure number="N.M" caption="..."><X /></Figure>`. Caption = what the figure shows, in the note's voice.
   Preserve the file's line endings (some files are CRLF). Leave non-figure TODOs (e.g. equations) alone and report them.
5. **Verify** `python .claude/skills/reading-diagrams/scripts/render_check.py <slug>` (e.g.
   `robot-learning/03-robot-rl`). It runs `astro build`, extracts every `svg.dg` from the built page, renders each
   in light + dark with headless Edge/Chrome, and prints PNG paths in a scratch dir. **Look at every PNG**
   (Read tool) and fix overlaps, clipped text, arrows that don't touch shapes, tiny text.
6. **Report**: figures added, files created, any leftover TODOs, anything approximated from the spec.

## Hard rules / gotchas

- Colours only via the `.dg-*` classes / `--dg-*` tokens in `src/styles/global.css` (they flip with `.dark`).
  Need a new tone → add tokens for both `.dg` and `.dark .dg`, plus class + marker tone in `DiagramDefs.astro`.
- Text: no KaTeX inside SVG. Use `Rich` markup (`x_t`, `x_{t+1}` → subscripts), unicode (θ π γ ∑ ⁺ ṗ),
  class `dg-math` for serif-italic math. Combining dots (q̇) render fine.
- Wrap `<FlowDiagram>` wrapper components in a `<div>` (a bare component root broke one preview tool).
- Design in viewBox units; the figure renders ≤672 px wide, so keep main text ≥14 units and avoid
  viewBoxes much wider than ~1000. Check small labels survive scaling.
- Route arrows to touch shapes (use `via` waypoints, `fromSide/toSide`); avoid crossings, accept one if needed.
- Don't kill processes to clean up servers (blocked by the permission classifier); tell the user instead.
- Headless full-page screenshots of very tall pages come out blank below ~15k px: always use `render_check.py`
  (renders the extracted SVGs) rather than a full-page screenshot.
