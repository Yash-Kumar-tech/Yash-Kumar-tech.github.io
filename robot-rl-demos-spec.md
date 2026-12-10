# Interactive Demos Spec: Robot (Reinforcement) Learning (`03-robot-rl.mdx`)

This document describes four lightweight, zero-backend interactive demos (pure SVG/Canvas + vanilla JS/TS) designed to be embedded directly inside [03-robot-rl.mdx](file:///c:/Programming/webProjects/yash-kumar-tech/src/content/reading/robot-learning/03-robot-rl.mdx).

---

## 1. Demo A: HIL-SERL Dual-Buffer & Human-Intervention Sandbox

**Component:** `src/components/demos/HilSerlDemo.astro`  
**Best placement:** Inside **Section 3.2.3** right after `<Figure number="3.2">` (around line 223) or at the start of **Section 3.2.4** right after `<Figure number="3.3">` (around line 229 of `03-robot-rl.mdx`).

### Interactive Controls & Behavior
- **2D Reaching + Hazard Environment:** A small agent/end-effector starts from $s_0$ and tries to reach a goal while avoiding a hazard zone (representing hardware limits or collision).
- **Mode Toggles:**
  - **Pure Online RL:** Starts from scratch with erratic early exploration and frequent hazard violations.
  - **RLPD (50/50 Offline + Online):** Enables pre-loaded offline demonstrations $D_{\text{offline}}$ and balanced 50/50 batch sampling.
  - **HIL-SERL (Human Interventions):** Lets the user **click/drag** to steer/correct the agent whenever it drifts toward the hazard.
- **Dual-Buffer Telemetry:**
  - Live bar/counter for **Online Buffer** vs. **Offline Buffer** size.
  - Visually highlights that autonomous transitions go to the **online buffer only**, while human intervention transitions $\{s_k^{\text{human}}, a_k^{\text{human}}, r_k^{\text{human}}, s_{k+1}^{\text{human}}\}$ are written to **both buffers**, accelerating recovery.
- **Live Readout:** Episode success rate, cumulative hazard violations, and Play/Pause/Reset controls.

---

## 2. Demo B: Reward Shaping, Specification Gaming & $\gamma$ Explorer

**Component:** `src/components/demos/RewardShapingDemo.astro`  
**Best placement:** Inside **Section 3.1** after the value functions ($V_\pi, Q_\pi$, around line 98) or inside **Section 3.3 Limitations: Simulators & Reward Design** (around line 675 of `03-robot-rl.mdx`).

### Interactive Controls & Behavior
- **Instant Tabular Value Iteration:** Solves a small 2D grid/workspace in <5 ms per update and renders a live **$V(s)$ heatmap** alongside the induced greedy trajectory.
- **Reward Preset Tabs:**
  1. **Sparse:** $+1$ only at goal (clean optimal path, but zero gradient far from goal).
  2. **Well-Shaped Dense:** Distance-to-goal shaping + obstacle penalty.
  3. **Flawed Dense (Reward Hacking):** A poorly tuned proxy bonus (e.g., per-step proximity or speed reward) that causes the agent to farm points or stall at a local optimum instead of reaching the goal.
- **Discount Factor ($\gamma$) Slider:** `0.50` to `0.99`
  - Displays effective horizon $\frac{1}{1-\gamma}$.
  - Low $\gamma$: myopic behavior that takes greedy shortcuts or stalls before a long detour.
  - High $\gamma$: routes cleanly around obstacles to reach the distant goal.

---

## 3. Demo C: MaxEnt / SAC Entropy Temperature ($\alpha$) & Policy Diversity

**Component:** `src/components/demos/MaxEntTemperatureDemo.astro`  
**Best placement:** Inside **Section 3.2.1 Sample-efficient RL** right after the Soft Actor-Critic equations (around line 198 of `03-robot-rl.mdx`).

### Interactive Controls & Behavior
- **Two-Path Obstacle Workspace:** A start state with two routes around a central obstacle (e.g., a narrow, slightly shorter gap vs. a wider, safer detour).
- **Entropy Temperature ($\alpha$) Slider:** `0.01` to `2.0`
  - Solves Soft Value Iteration in real time (<5 ms) and renders the Boltzmann policy $\pi(a \mid s) \propto \exp(Q(s, a) / \alpha)$ as directional action arrows + sampled stochastic rollouts.
  - **Low $\alpha$ ($\to 0$):** Collapses to a single deterministic DDPG-like path.
  - **Moderate $\alpha$:** Discovers diverse, multi-modal paths around the obstacle.
  - **High $\alpha$:** Approaches uniform random exploration.

---

## 4. Demo D: Domain Randomization & Over-Regularization Sandbox

**Component:** `src/components/demos/DomainRandomizationDemo.astro`  
**Best placement:** Inside **Section 3.2 Real-world RL for Robotics**, right after the Domain Randomization / AutoDR paragraphs (around line 122 of `03-robot-rl.mdx`).

### Interactive Controls & Behavior
- **Simulated vs. Real Dynamics ($\xi \sim \mathcal{U}(a, b)$ vs. $\xi_{\text{real}}$):** A 1D/2D pushing or balancing task parameterized by a hidden physical parameter $\xi$ (e.g., surface friction or object mass).
- **Controls:**
  - **Randomization Width** slider (narrow / balanced / excessively wide $\mathcal{U}(a, b)$).
  - **AutoDR Step** button: widens bounds by $\Delta$ when training success passes a threshold.
  - **"Real-World" Test $\xi_{\text{real}}$** slider to evaluate out-of-distribution transfer.
- **Live Readout:** Shows **low-entropy failure** when $\xi_{\text{real}} \notin [a, b]$ and **over-regularized / sluggish performance** when $[a, b]$ is excessively wide.

---

## 5. How to Add Them to `03-robot-rl.mdx`

### Step 1: Create the Astro Components
Place the chosen components in `src/components/demos/` (matching the monochrome + `JetBrains Mono` styling of [Figure.astro](file:///c:/Programming/webProjects/yash-kumar-tech/src/components/diagrams/Figure.astro), [PlanarKinematicsDemo.astro](file:///c:/Programming/webProjects/yash-kumar-tech/src/components/demos/PlanarKinematicsDemo.astro), and [FeedbackObstacleDemo.astro](file:///c:/Programming/webProjects/yash-kumar-tech/src/components/demos/FeedbackObstacleDemo.astro)).

Use `initDemo()` + `document.addEventListener('astro:after-swap', initDemo)` so Astro view transitions re-initialize cleanly.

### Step 2: Import & Embed in `03-robot-rl.mdx`
Add the imports below the existing diagram imports (around lines 16–19):

```mdx
import HilSerlDemo from '../../../components/demos/HilSerlDemo.astro';
import RewardShapingDemo from '../../../components/demos/RewardShapingDemo.astro';
import MaxEntTemperatureDemo from '../../../components/demos/MaxEntTemperatureDemo.astro';
import DomainRandomizationDemo from '../../../components/demos/DomainRandomizationDemo.astro';
```

Then embed the components inline at the target sections (recommended starting pair: `<HilSerlDemo />` and `<RewardShapingDemo />`).
