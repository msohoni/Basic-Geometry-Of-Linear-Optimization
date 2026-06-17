# Codex prompt: extend the Custom Molder LP Geometry Explorer

You are working on a static web application in this folder with three files: `index.html`, `styles.css`, and `app.js`. The app teaches two-variable linear programming geometry using the Custom Molder problem.

## Core mathematical model

Use the default Custom Molder LP with variables measured in hundreds of cases:

```text
max Z = 500 x1 + 450 x2
s.t.
  6 x1 + 5 x2 <= 60
  10 x1 + 20 x2 <= 150
  x1 <= 8
  x1 >= 0, x2 >= 0
```

## Learning objectives

Implement and refine features so students can:

1. Construct the feasible region by turning constraints on one at a time.
2. See that the feasible region is the intersection of half-planes.
3. Sweep iso-profit lines over the feasible region and see why the finite optimum is attained at a vertex.
4. Change objective coefficients `c1` and `c2` and see the objective line rotate, including pivots to adjacent vertices and multiple-optimum edge cases.
5. Change constraint coefficients and right-hand sides and see the feasible region expand, shrink, become infeasible, or become unbounded with respect to the objective.
6. Read a table of candidate vertices, objective values, binding constraints, nonbinding constraints, and slack.

## Technical requirements

- Keep the app runnable by opening `index.html`; do not require a build step.
- Use SVG or Canvas for the plot; the current app uses SVG.
- Preserve the dependency-free design unless adding a library is explicitly requested.
- Keep all calculations client-side.
- Use robust 2-D half-plane clipping for the visible feasible region.
- Detect infeasibility and objective unboundedness for the scenarios provided.
- Do not silently fail when constraints are parallel, redundant, or contradictory.

## Suggested enhancements

- Add draggable constraint lines with handles for RHS changes.
- Add a quiz mode: ask students to predict the next optimal vertex before revealing it.
- Add “binding cone” visualization showing the range of objective slopes for which the current vertex remains optimal.
- Add shadow-price mode for RHS sensitivity: plot `Z*(b_i)` as a piecewise linear marginal value function.
- Add export of the current SVG plot as a PNG.
- Add a teacher-notes drawer with explanations for each scenario.

## Acceptance tests

- Default scenario identifies the unique optimum near `(6.43, 4.29)` with `Z* ≈ 5142.86`.
- Default binding constraints are Production and Storage; Demand has positive slack.
- With `c1 = 100, c2 = 450`, the optimum moves to `(0, 7.5)`.
- With `c1 = 1500, c2 = 450`, the optimum moves to `(8, 2.4)`.
- With `c1 = 100, c2 = 200`, the app shows multiple optima along the storage edge.
- Infeasible scenario reports no feasible region.
- Unbounded scenario reports that profit can improve without bound.
