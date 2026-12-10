# Interactive Demos Spec: Classical Robotics (`02-classical-robotics.mdx`)

This document describes two lightweight, zero-backend interactive demos (pure SVG + vanilla JS, ~3–5 KB each) designed to be embedded directly inside [02-classical-robotics.mdx](file:///c:/Programming/webProjects/yash-kumar-tech/src/content/reading/robot-learning/02-classical-robotics.mdx).

---

## 1. Demo A: Planar FK / IK / Diff-IK Playground

**Component:** `src/components/demos/PlanarKinematicsDemo.astro`  
**Best placement:** Right after the Forward/Inverse Kinematics definitions and diff-IK equations (around lines 82–112 of `02-classical-robotics.mdx`).

### Interactive Modes (Tabs)
1. **Forward Kinematics (FK):**
   - Sliders for $\theta_1 \in [-\pi, \pi]$ and $\theta_2 \in [-\pi, \pi]$.
   - Live SVG rendering of the 2-link arm (links of length $l$), reachable disk $\|p\|_2 \le 2l$, and live readout of:
     $$p_x = l\cos(\theta_1) + l\cos(\theta_1 + \theta_2), \quad p_y = l\sin(\theta_1) + l\sin(\theta_1 + \theta_2)$$
2. **Inverse Kinematics (IK):**
   - Click or drag target $p^* = (p_x^*, p_y^*)$ inside the workspace.
   - Computes and displays **both** analytical solutions (elbow-up in solid ink, elbow-down in dashed muted stroke) using the law of cosines:
     $$\cos\theta_2 = \frac{\|p^*\|_2^2 - 2l^2}{2l^2}$$
   - Shows a clear "out of reach" indicator when $\|p^*\|_2 > 2l$.
3. **Differential IK + Constraints:**
   - Toggle **Table Surface** ($\theta_1 \in [0, \pi]$) and **Workspace Obstacle** (circular exclusion zone).
   - Drag $p^*$ continuously to watch $\dot{q} = J(q)^+(\dot{p}^* + k_p \Delta p)$ track the target in real time, and observe velocity spikes / stalling near kinematic singularities ($\theta_2 \to 0$ or $\pi$, where $\det J(q) = l^2 \sin\theta_2 \to 0$).

---

## 2. Demo B: Feedback Gain & Moving-Obstacle Sandbox

**Component:** `src/components/demos/FeedbackObstacleDemo.astro`  
**Best placement:** Inside **Section 2.3.1 Adding Feedback Loops**, right after `<Figure number="2.4">` (around line 131 of `02-classical-robotics.mdx`).

### Interactive Controls
- **Proportional Gain ($k_p$) slider:** `0.5` to `12.0`
  - Low $k_p$: sluggish tracking, lags behind moving target or collides with obstacle.
  - High $k_p$: aggressive correction, visible ringing/overshoot.
- **Obstacle Disturbance ($\epsilon \sim \mathcal{N}(0, 1)$) toggle:** Adds stochastic jitter to the moving obstacle's horizontal velocity $\dot{x}_B$.
- **Clearance Repulsion toggle:** Enforces minimum distance between link midpoint and $x_B$ at every control cycle.
- **Live Readout:** Displays current tracking error $\|\Delta p\|_2$, minimum obstacle clearance $d$, and a Play/Pause/Reset button.

---

## 3. How to Add Them to `02-classical-robotics.mdx`

### Step 1: Create the Astro Components
Place both components in `src/components/demos/` (matching the monochrome + `JetBrains Mono` styling of [Figure.astro](file:///c:/Programming/webProjects/yash-kumar-tech/src/components/diagrams/Figure.astro) and [SteerLMDemo.astro](file:///c:/Programming/webProjects/yash-kumar-tech/src/components/SteerLMDemo.astro)):
- `src/components/demos/PlanarKinematicsDemo.astro`
- `src/components/demos/FeedbackObstacleDemo.astro`

Use `initDemo()` + `document.addEventListener('astro:after-swap', initDemo)` so Astro view transitions re-initialize cleanly.

### Step 2: Import & Embed in `02-classical-robotics.mdx`
Add the imports right below the existing diagram imports (around line 21):

```mdx
import PlanarKinematicsDemo from '../../../components/demos/PlanarKinematicsDemo.astro';
import FeedbackObstacleDemo from '../../../components/demos/FeedbackObstacleDemo.astro';
```

Then embed them inline where the concepts are introduced:

```mdx
<!-- After the diff-IK section (around line 111) -->
<PlanarKinematicsDemo />

<!-- Inside Section 2.3.1, after Figure 2.4 (around line 131) -->
<FeedbackObstacleDemo />
```

### Step 3: Verify Build
```powershell
npm run build
```
Both components run 100% client-side with zero external dependencies and deploy directly to GitHub Pages.
