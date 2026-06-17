# Custom Molder LP Geometry Explorer

A static, dependency-free web page application for teaching the two-variable geometry of the Custom Molder linear program.

## What it teaches

- How each linear constraint contributes a half-plane.
- How the feasible region is the intersection of enabled half-planes.
- Why a finite LP optimum occurs at a vertex when it exists.
- How iso-profit lines sweep across the feasible region.
- How changing objective coefficients rotates the objective line and can pivot the optimum from one vertex to another.
- How changing constraint coefficients or right-hand sides expands/shrinks the feasible region, can create infeasibility, or can produce an LP that is unbounded with respect to the objective.

## Run locally

No build tools are required.

1. Unzip the folder.
2. Open `index.html` in a modern browser.

For classroom deployment, you can also serve the directory with:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Default LP formulation

The default model uses decision variables measured in hundreds of cases:

```text
max Z = 500 x1 + 450 x2
s.t.
  6 x1 + 5 x2 <= 60       Production capacity
  10 x1 + 20 x2 <= 150    Storage capacity
  x1 <= 8                 Demand for six-ounce glasses
  x1, x2 >= 0             Non-negativity
```

## Classroom flow

1. Use **Feasible region builder** and add constraints one at a time.
2. Use **Animate sweep** to show iso-profit lines moving in the improving direction.
3. Move **c1** and **c2** to show objective rotation and vertex pivots.
4. Edit the constraint table to change `a1`, `a2`, sense, and RHS.
5. Load the **infeasible**, **unbounded**, and **multiple optima** scenarios.

## Files

- `index.html` — app layout
- `styles.css` — visual styling
- `app.js` — geometry, LP analysis, and SVG rendering
- `codex-prompt.md` — prompt for extending this app with Codex
