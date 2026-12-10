# Component reference (`src/components/diagrams/`)

| File | Purpose |
|---|---|
| `Figure.astro` | Card + numbered caption. Props: `number`, `caption`, `maxWidth`. Slot = the diagram. |
| `FlowDiagram.astro` | Data-driven flow-chart/block diagram renderer. |
| `PlanarArm.astro` | 2-link planar arm `<g>`; math-convention angles in degrees. |
| `Cylinder.astro` | Cylinder (queue/buffer/db) `<g>`; props `x y w h label tone(default|muted|accent|amber)`; `\n` in label. |
| `DiagramDefs.astro` | `<defs>`: arrow markers `#<uid>-arrow-{ink,muted,accent,warn,amber}` and patterns `#<uid>-hatch`, `#<uid>-hatch-warn`. |
| `Rich.astro` | `<Rich text="x_{t+1}" />` inside `<text>` → subscript tspans. |
| `geometry.ts` | `polar`, `arcPath`, `fk2`, `richSegments`. Angles: degrees, CCW positive, y up (converted to SVG). |
| Figure files | `So100ToPlanar`, `WorkspaceConstraints`, `MovingObstacle`, `FeedbackLoop`, `AgentEnvironment`, `AlgorithmStack`, `HilSerlArchitecture` — copy the closest one as a starting point. |

## FlowDiagram props
```
uid, width, height, title (aria), 
nodes:  { id, x, y (CENTRE), w?, h?, label ("\n" ok, Rich markup), sub?, shape?: box|circle|pill|plain, tone?: default|accent|warn|muted }
edges:  { from, to, fromSide?/toSide?: l|r|t|b, via?: [[x,y],...], label?, labelAt?: [x,y], labelAnchor?, dashed?, tone?: ink|muted|accent|warn|amber }
groups: { x, y, w, h, label? }   // dashed enclosing boxes
labels: { x, y, text, anchor?, tone?, math? }  // free text (20px; good for +/− signs)
```
Edges auto-route orthogonally (H-V-H or V-H-V) unless `via` given; label sits on the longest segment unless `labelAt`.

## PlanarArm props
`uid x y l t1 t2` (base joint position, link length, θ1, θ2 relative) + flags `foot frames arcs rotation lengthLabels eeLabel ghost lSide`.
`ghost` draws a dashed red forbidden configuration.

## CSS classes (global.css, scope = `<svg class="dg">`)
Text: `dg-t dg-t-sm dg-t-title dg-t-muted dg-t-accent dg-t-warn dg-t-amber dg-bold dg-mono dg-math`.
Lines: `dg-line[-muted|-accent|-warn|-amber] dg-dash dg-dot dg-thin`. Shapes: `dg-node[-accent|-warn|-muted|-amber]`,
`dg-box dg-box-accent dg-badge dg-group dg-region dg-obstacle dg-body`. Arm: `dg-link dg-link-ghost dg-joint dg-joint-locked dg-ee`.
Arrowheads: `marker-end={`url(#${uid}-arrow-ink)`}`.

## Palette semantics
ink = default structure · accent (blue) = active/learned/frozen policy · warn (red) = infeasible/obstacle/reward ·
amber = human-in-the-loop / highlights · muted = guides, locked, secondary labels.

## Shapes cookbook
Trapezoid: `<polygon class="dg-node-accent" points="…">` (policy = wide bottom, classifier = inverted).
Brace: quadratic path with a peak at the centre. Icons (snowflake = 3 crossed lines, flame = small path) drawn inline.
