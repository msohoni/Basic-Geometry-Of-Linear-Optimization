/* Custom Molder LP Geometry Explorer
   Static, dependency-free app for teaching 2-variable linear programming geometry. */

const EPS = 1e-7;
const SVG_NS = "http://www.w3.org/2000/svg";
const colors = ["#2563eb", "#16a34a", "#f97316", "#7c3aed", "#0f766e", "#dc2626", "#9333ea", "#0891b2"];

const scenarios = {
  default: {
    note: "The original custom molder LP: a bounded feasible polygon and a unique optimum at the production/storage intersection.",
    obj: { c1: 500, c2: 450, alpha: 1000 },
    plot: { xmin: 0, xmax: 12, ymin: 0, ymax: 12 },
    constraints: defaultConstraints()
  },
  c1Low: {
    note: "Lowering c₁ rotates the iso-profit lines. The optimal vertex moves to the x₂-heavy storage vertex.",
    obj: { c1: 100, c2: 450, alpha: 1000 },
    plot: { xmin: 0, xmax: 12, ymin: 0, ymax: 12 },
    constraints: defaultConstraints()
  },
  c1High: {
    note: "Increasing c₁ rotates the objective in the opposite direction. The optimal vertex moves to the demand/production corner.",
    obj: { c1: 1500, c2: 450, alpha: 1000 },
    plot: { xmin: 0, xmax: 12, ymin: 0, ymax: 12 },
    constraints: defaultConstraints()
  },
  multiple: {
    note: "When the objective is parallel to a binding edge, every point on that edge is optimal. Here c = (100, 200) is parallel to the storage constraint normal.",
    obj: { c1: 100, c2: 200, alpha: 1000 },
    plot: { xmin: 0, xmax: 12, ymin: 0, ymax: 12 },
    constraints: defaultConstraints()
  },
  rhsTight: {
    note: "Tightening the production RHS shrinks the feasible region; relaxing it expands the feasible region.",
    obj: { c1: 500, c2: 450, alpha: 1000 },
    plot: { xmin: 0, xmax: 12, ymin: 0, ymax: 12 },
    constraints: defaultConstraints().map(c => c.id === "prod" ? { ...c, rhs: 45 } : c)
  },
  infeasible: {
    note: "The constraints x₁ + x₂ ≤ 4 and x₁ + x₂ ≥ 7 contradict each other, so their intersection is empty.",
    obj: { c1: 500, c2: 450, alpha: 1000 },
    plot: { xmin: 0, xmax: 10, ymin: 0, ymax: 10 },
    constraints: [
      { id: "tightA", name: "Upper total", a: 1, b: 1, sense: "<=", rhs: 4, enabled: true, locked: false, color: colors[0], step: 2 },
      { id: "tightB", name: "Lower total", a: 1, b: 1, sense: ">=", rhs: 7, enabled: true, locked: false, color: colors[1], step: 3 },
      nonnegX(), nonnegY()
    ]
  },
  unbounded: {
    note: "With only non-negativity constraints, the feasible region is the first quadrant. Since profit improves toward the northeast, the LP is unbounded for this objective.",
    obj: { c1: 500, c2: 450, alpha: 1000 },
    plot: { xmin: 0, xmax: 12, ymin: 0, ymax: 12 },
    constraints: [
      { ...nonnegX(), enabled: true },
      { ...nonnegY(), enabled: true }
    ]
  }
};

let state = deepClone(scenarios.default);
let autoAlpha = false;
let currentStep = 4;
let animationTimer = null;
let latestAnalysis = null;

const dom = {};

document.addEventListener("DOMContentLoaded", () => {
  cacheDom();
  initializeUi();
  loadScenario("default");
});

function defaultConstraints() {
  return [
    { id: "prod", name: "Production", a: 6, b: 5, sense: "<=", rhs: 60, enabled: true, locked: false, color: colors[0], step: 2 },
    { id: "store", name: "Storage", a: 10, b: 20, sense: "<=", rhs: 150, enabled: true, locked: false, color: colors[1], step: 3 },
    { id: "demand", name: "Demand for x₁", a: 1, b: 0, sense: "<=", rhs: 8, enabled: true, locked: false, color: colors[2], step: 4 },
    nonnegX(),
    nonnegY()
  ];
}

function nonnegX() {
  return { id: "x1non", name: "Non-negativity x₁", a: 1, b: 0, sense: ">=", rhs: 0, enabled: true, locked: true, color: "#64748b", step: 1 };
}

function nonnegY() {
  return { id: "x2non", name: "Non-negativity x₂", a: 0, b: 1, sense: ">=", rhs: 0, enabled: true, locked: true, color: "#64748b", step: 1 };
}

function cacheDom() {
  dom.plot = document.getElementById("plot");
  dom.statusBar = document.getElementById("statusBar");
  dom.modelEquations = document.getElementById("modelEquations");
  dom.constraintChecklist = document.getElementById("constraintChecklist");
  dom.verticesTable = document.getElementById("verticesTable");
  dom.bindingTable = document.getElementById("bindingTable");
  dom.explainBox = document.getElementById("explainBox");
  dom.objectiveFormula = document.getElementById("objectiveFormula");
  dom.objectiveReadout = document.getElementById("objectiveReadout");
  dom.c1Range = document.getElementById("c1Range");
  dom.c1Input = document.getElementById("c1Input");
  dom.c2Range = document.getElementById("c2Range");
  dom.c2Input = document.getElementById("c2Input");
  dom.alphaRange = document.getElementById("alphaRange");
  dom.alphaInput = document.getElementById("alphaInput");
  dom.snapOptimum = document.getElementById("snapOptimum");
  dom.animateSweep = document.getElementById("animateSweep");
  dom.constraintTableBody = document.querySelector("#constraintTable tbody");
  dom.scenarioSelect = document.getElementById("scenarioSelect");
  dom.scenarioNote = document.getElementById("scenarioNote");
  dom.xMaxInput = document.getElementById("xMaxInput");
  dom.yMaxInput = document.getElementById("yMaxInput");
}

function initializeUi() {
  document.getElementById("resetDefault").addEventListener("click", () => loadScenario("default"));
  document.getElementById("printView").addEventListener("click", () => window.print());
  dom.scenarioSelect.addEventListener("change", e => loadScenario(e.target.value));

  document.querySelectorAll(".stepButton").forEach(btn => {
    btn.addEventListener("click", () => applyBuildStep(Number(btn.dataset.step)));
  });

  bindObjectivePair(dom.c1Range, dom.c1Input, "c1");
  bindObjectivePair(dom.c2Range, dom.c2Input, "c2");

  dom.alphaRange.addEventListener("input", e => {
    autoAlpha = false;
    state.obj.alpha = Number(e.target.value);
    dom.alphaInput.value = roundForInput(state.obj.alpha);
    redraw();
  });
  dom.alphaInput.addEventListener("change", e => {
    autoAlpha = false;
    state.obj.alpha = Number(e.target.value);
    dom.alphaRange.value = state.obj.alpha;
    redraw();
  });
  dom.snapOptimum.addEventListener("click", () => {
    if (latestAnalysis?.finiteOptimum) {
      autoAlpha = true;
      state.obj.alpha = latestAnalysis.bestZ;
      syncObjectiveInputs();
      redraw();
    }
  });
  dom.animateSweep.addEventListener("click", animateSweep);

  document.getElementById("addConstraint").addEventListener("click", addConstraint);
  document.getElementById("autoScale").addEventListener("click", () => { autoScalePlot(); redrawAllControls(); });

  dom.xMaxInput.addEventListener("change", e => {
    state.plot.xmax = Math.max(1, Number(e.target.value) || 12);
    redraw();
  });
  dom.yMaxInput.addEventListener("change", e => {
    state.plot.ymax = Math.max(1, Number(e.target.value) || 12);
    redraw();
  });
}

function bindObjectivePair(range, input, key) {
  range.addEventListener("input", e => {
    state.obj[key] = Number(e.target.value);
    input.value = state.obj[key];
    autoAlpha = false;
    redraw();
  });
  input.addEventListener("change", e => {
    const value = Number(e.target.value);
    state.obj[key] = Number.isFinite(value) ? value : 0;
    range.value = state.obj[key];
    autoAlpha = false;
    redraw();
  });
}

function loadScenario(name) {
  stopAnimation();
  const scenario = scenarios[name] || scenarios.default;
  state = deepClone(scenario);
  autoAlpha = false;
  currentStep = name === "unbounded" ? 1 : 4;
  dom.scenarioSelect.value = name;
  dom.scenarioNote.textContent = scenario.note;
  redrawAllControls();
}

function redrawAllControls() {
  syncObjectiveInputs();
  renderConstraintTable();
  renderChecklist();
  updateStepButtons();
  dom.xMaxInput.value = state.plot.xmax;
  dom.yMaxInput.value = state.plot.ymax;
  redraw();
}

function syncObjectiveInputs() {
  dom.c1Range.value = state.obj.c1;
  dom.c1Input.value = roundForInput(state.obj.c1);
  dom.c2Range.value = state.obj.c2;
  dom.c2Input.value = roundForInput(state.obj.c2);
  dom.alphaRange.value = roundForInput(state.obj.alpha);
  dom.alphaInput.value = roundForInput(state.obj.alpha);
}

function applyBuildStep(step) {
  currentStep = step;
  const order = { x1non: 1, x2non: 1, prod: 2, store: 3, demand: 4 };
  state.constraints.forEach(c => {
    if (order[c.id]) c.enabled = order[c.id] <= step;
    else c.enabled = false;
  });
  autoAlpha = false;
  renderConstraintTable();
  renderChecklist();
  updateStepButtons();
  redraw();
}

function updateStepButtons() {
  document.querySelectorAll(".stepButton").forEach(btn => {
    btn.classList.toggle("active", Number(btn.dataset.step) === currentStep);
  });
}

function renderChecklist() {
  dom.constraintChecklist.innerHTML = "";
  state.constraints
    .slice()
    .sort((a, b) => (a.step || 99) - (b.step || 99))
    .forEach(c => {
      const item = document.createElement("label");
      item.className = "check-item";
      item.innerHTML = `
        <input type="checkbox" ${c.enabled ? "checked" : ""} data-id="${c.id}">
        <span>
          <span class="constraint-name"><span class="constraint-color" style="background:${c.color}"></span>${escapeHtml(c.name)}</span>
          <span class="constraint-equation">${constraintText(c)}</span>
        </span>`;
      const cb = item.querySelector("input");
      cb.addEventListener("change", e => {
        c.enabled = e.target.checked;
        currentStep = -1;
        renderConstraintTable();
        updateStepButtons();
        redraw();
      });
      dom.constraintChecklist.appendChild(item);
    });
}

function renderConstraintTable() {
  dom.constraintTableBody.innerHTML = "";
  state.constraints.forEach(c => {
    const tr = document.createElement("tr");
    tr.dataset.id = c.id;
    const locked = c.locked ? "disabled" : "";
    tr.innerHTML = `
      <td><input class="enabled" type="checkbox" ${c.enabled ? "checked" : ""}></td>
      <td><input class="name" type="text" value="${escapeAttr(c.name)}" ${locked}></td>
      <td><input class="a" type="number" step="0.1" value="${roundForInput(c.a)}" ${locked}></td>
      <td><input class="b" type="number" step="0.1" value="${roundForInput(c.b)}" ${locked}></td>
      <td>
        <select class="sense" ${locked}>
          <option value="<=" ${c.sense === "<=" ? "selected" : ""}>≤</option>
          <option value=">=" ${c.sense === ">=" ? "selected" : ""}>≥</option>
        </select>
      </td>
      <td><input class="rhs" type="number" step="0.1" value="${roundForInput(c.rhs)}" ${locked}></td>
      <td><button class="remove" ${c.locked ? "disabled" : ""} title="Remove constraint">×</button></td>`;
    dom.constraintTableBody.appendChild(tr);
  });

  dom.constraintTableBody.querySelectorAll("tr").forEach(tr => {
    const c = findConstraint(tr.dataset.id);
    tr.querySelector(".enabled").addEventListener("change", e => {
      c.enabled = e.target.checked;
      currentStep = -1;
      renderChecklist();
      updateStepButtons();
      redraw();
    });
    if (!c.locked) {
      tr.querySelector(".name").addEventListener("change", e => { c.name = e.target.value || "Constraint"; renderChecklist(); redraw(); });
      tr.querySelector(".a").addEventListener("input", e => { c.a = finiteNumber(e.target.value, 0); renderChecklist(); redraw(); });
      tr.querySelector(".b").addEventListener("input", e => { c.b = finiteNumber(e.target.value, 0); renderChecklist(); redraw(); });
      tr.querySelector(".sense").addEventListener("change", e => { c.sense = e.target.value; renderChecklist(); redraw(); });
      tr.querySelector(".rhs").addEventListener("input", e => { c.rhs = finiteNumber(e.target.value, 0); renderChecklist(); redraw(); });
      tr.querySelector(".remove").addEventListener("click", () => {
        state.constraints = state.constraints.filter(x => x.id !== c.id);
        renderConstraintTable();
        renderChecklist();
        redraw();
      });
    }
  });
}

function addConstraint() {
  const id = `c${Date.now()}`;
  const editableCount = state.constraints.filter(c => !c.locked).length;
  state.constraints.splice(Math.max(0, state.constraints.length - 2), 0, {
    id,
    name: `Constraint ${editableCount + 1}`,
    a: 1,
    b: 1,
    sense: "<=",
    rhs: 10,
    enabled: true,
    locked: false,
    color: colors[editableCount % colors.length],
    step: 99
  });
  currentStep = -1;
  redrawAllControls();
}

function findConstraint(id) {
  return state.constraints.find(c => c.id === id);
}

function redraw() {
  latestAnalysis = analyzeState();
  if (autoAlpha && latestAnalysis.finiteOptimum) {
    state.obj.alpha = latestAnalysis.bestZ;
  }
  updateAlphaControls(latestAnalysis);
  renderModelEquations();
  renderObjectiveReadout(latestAnalysis);
  renderStatus(latestAnalysis);
  renderExplanation(latestAnalysis);
  renderVerticesTable(latestAnalysis);
  renderBindingTable(latestAnalysis);
  renderPlot(latestAnalysis);
}

function renderModelEquations() {
  const rows = [];
  rows.push(`max Z = ${fmt(state.obj.c1)}x₁ + ${fmt(state.obj.c2)}x₂`);
  rows.push("s.t.");
  state.constraints.filter(c => c.enabled).forEach(c => rows.push(`  ${constraintText(c)}`));
  dom.modelEquations.innerHTML = rows.map(escapeHtml).join("<br>");
  dom.objectiveFormula.textContent = `Maximize Z = ${fmt(state.obj.c1)}x₁ + ${fmt(state.obj.c2)}x₂`;
}

function renderObjectiveReadout(a) {
  const slope = Math.abs(state.obj.c2) < EPS ? "vertical iso-profit lines" : `slope = ${fmt(-state.obj.c1 / state.obj.c2)}`;
  let text = `Iso-profit line: ${fmt(state.obj.c1)}x₁ + ${fmt(state.obj.c2)}x₂ = α. ${slope}.`;
  if (a.finiteOptimum) {
    text += `<br>Best α = Z* = ${fmt(a.bestZ)} at ${a.bestPoints.map(p => pointText(p)).join(" and ")}.`;
  } else if (a.status === "unbounded") {
    text += `<br>The improving direction is unbounded, so no finite best α exists.`;
  }
  dom.objectiveReadout.innerHTML = text;
}

function renderStatus(a) {
  dom.statusBar.className = "status-bar";
  if (a.status === "infeasible") {
    dom.statusBar.classList.add("bad");
    dom.statusBar.textContent = "Infeasible: no point satisfies all enabled constraints.";
  } else if (a.status === "unbounded") {
    dom.statusBar.classList.add("warn");
    dom.statusBar.textContent = `Unbounded with respect to the objective: profit can improve forever along direction ${pointText(a.unboundedDirection)}.`;
  } else if (a.status === "multiple") {
    dom.statusBar.classList.add("good");
    dom.statusBar.textContent = `Multiple optimal solutions: the objective line touches an edge. Z* = ${fmt(a.bestZ)}.`;
  } else if (a.status === "optimal") {
    dom.statusBar.classList.add("good");
    dom.statusBar.textContent = `Unique optimum: ${pointText(a.bestPoints[0])}, Z* = ${fmt(a.bestZ)}.`;
  } else {
    dom.statusBar.classList.add("warn");
    dom.statusBar.textContent = "Feasible set detected, but no finite vertex was found in the current model.";
  }
}

function renderExplanation(a) {
  let html = "";
  if (a.status === "infeasible") {
    html = `<strong>Geometry:</strong> each constraint contributes a half-plane. The feasible region is their intersection. Here the intersection is empty, so there is no production plan that satisfies all constraints.`;
  } else if (a.status === "unbounded") {
    html = `<strong>Geometry:</strong> the feasible region exists, but it has a ray in a direction that improves the objective. Sliding the iso-profit line in that direction never reaches a last vertex, so the maximum is not finite.`;
  } else if (a.finiteOptimum) {
    const binding = a.bindingAtBest.map(c => c.name).join(", ") || "none";
    if (a.status === "multiple") {
      html = `<strong>Geometry:</strong> the iso-profit line is parallel to a binding edge. The highlighted optimal vertices have the same objective value, so every point on the edge connecting them is optimal.`;
    } else {
      html = `<strong>Geometry:</strong> slide the dashed iso-profit line in the objective-vector direction until it is about to leave the feasible region. The last contact is a corner point. Here the binding constraints are <strong>${escapeHtml(binding)}</strong>.`;
    }
    html += `<br><strong>Teaching prompt:</strong> before changing a slider, ask students which constraint will become binding next and which vertex the objective will pivot to.`;
  } else {
    html = `<strong>Geometry:</strong> the visible half-plane intersection is nonempty. Add more constraints or adjust coefficients to create finite vertices.`;
  }
  dom.explainBox.innerHTML = html;
}

function renderVerticesTable(a) {
  if (!a.vertices.length) {
    dom.verticesTable.innerHTML = `<p class="small">No finite vertices found.</p>`;
    return;
  }
  const bestSet = new Set(a.bestPoints.map(p => keyPoint(p)));
  const rows = a.vertices.map((p, i) => {
    const z = objectiveValue(p);
    const opt = bestSet.has(keyPoint(p));
    return `<tr><td>${opt ? '<span class="badge opt">optimal</span>' : `V${i + 1}`}</td><td>${fmt(p.x)}</td><td>${fmt(p.y)}</td><td>${fmt(z)}</td></tr>`;
  }).join("");
  dom.verticesTable.innerHTML = `<table><thead><tr><th>Vertex</th><th>x₁</th><th>x₂</th><th>Z</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function renderBindingTable(a) {
  if (!a.finiteOptimum) {
    dom.bindingTable.innerHTML = `<p class="small">Constraint slack is shown after a finite optimum is found.</p>`;
    return;
  }
  const p = a.bestPoints[0];
  const rows = state.constraints.filter(c => c.enabled).map(c => {
    const lhs = c.a * p.x + c.b * p.y;
    const slack = c.sense === "<=" ? c.rhs - lhs : lhs - c.rhs;
    const binding = Math.abs(slack) < 1e-4;
    return `<tr><td>${escapeHtml(c.name)}</td><td>${fmt(lhs)}</td><td>${constraintSymbol(c.sense)} ${fmt(c.rhs)}</td><td>${fmt(Math.max(0, slack))}</td><td><span class="badge ${binding ? 'binding' : 'nonbinding'}">${binding ? 'binding' : 'nonbinding'}</span></td></tr>`;
  }).join("");
  dom.bindingTable.innerHTML = `<table><thead><tr><th>Constraint</th><th>LHS</th><th>RHS</th><th>Slack</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function updateAlphaControls(a) {
  const corners = [
    { x: state.plot.xmin, y: state.plot.ymin },
    { x: state.plot.xmax, y: state.plot.ymin },
    { x: state.plot.xmax, y: state.plot.ymax },
    { x: state.plot.xmin, y: state.plot.ymax }
  ];
  const zs = corners.map(objectiveValue);
  if (a.vertices.length) zs.push(...a.vertices.map(objectiveValue));
  let minZ = Math.min(...zs);
  let maxZ = Math.max(...zs);
  if (Math.abs(maxZ - minZ) < EPS) { minZ -= 100; maxZ += 100; }
  const pad = 0.12 * (maxZ - minZ);
  minZ -= pad;
  maxZ += pad;
  if (a.finiteOptimum && autoAlpha) state.obj.alpha = a.bestZ;
  if (state.obj.alpha < minZ || state.obj.alpha > maxZ) {
    if (!a.finiteOptimum || !autoAlpha) state.obj.alpha = clamp(state.obj.alpha, minZ, maxZ);
  }
  dom.alphaRange.min = Math.floor(minZ);
  dom.alphaRange.max = Math.ceil(maxZ);
  dom.alphaRange.value = roundForInput(state.obj.alpha);
  dom.alphaInput.value = roundForInput(state.obj.alpha);
  dom.snapOptimum.disabled = !a.finiteOptimum;
}

function analyzeState() {
  const enabled = state.constraints.filter(c => c.enabled && !isZeroConstraint(c));
  const displayPoly = clipPolygonToBox(enabled, state.plot);
  const big = 100000;
  const bigPoly = clipPolygonToBox(enabled, { xmin: -big, xmax: big, ymin: -big, ymax: big });
  const vertices = computeVertices(enabled).sort((p, q) => p.x === q.x ? p.y - q.y : p.x - q.x);
  const feasible = bigPoly.length >= 3 && Math.abs(polyArea(bigPoly)) > 1e-5;
  const base = { enabled, displayPoly, bigPoly, vertices, feasible, finiteOptimum: false, bestPoints: [], bestZ: NaN, bindingAtBest: [], status: "unknown", unboundedDirection: null };
  if (!feasible) {
    base.status = "infeasible";
    return base;
  }
  const unboundedDirection = findUnboundedDirection(enabled, state.obj);
  if (unboundedDirection) {
    base.status = "unbounded";
    base.unboundedDirection = unboundedDirection;
    return base;
  }
  if (!vertices.length) {
    base.status = "feasible-no-vertex";
    return base;
  }
  const values = vertices.map(p => objectiveValue(p));
  const bestZ = Math.max(...values);
  const bestPoints = uniquePoints(vertices.filter(p => Math.abs(objectiveValue(p) - bestZ) <= 1e-4));
  base.finiteOptimum = true;
  base.bestZ = bestZ;
  base.bestPoints = bestPoints;
  base.bindingAtBest = enabled.filter(c => isBinding(c, bestPoints[0]));
  base.status = bestPoints.length > 1 ? "multiple" : "optimal";
  return base;
}

function clipPolygonToBox(constraints, box) {
  let poly = [
    { x: box.xmin, y: box.ymin },
    { x: box.xmax, y: box.ymin },
    { x: box.xmax, y: box.ymax },
    { x: box.xmin, y: box.ymax }
  ];
  for (const c of constraints) {
    poly = clipPolygon(poly, c);
    if (!poly.length) break;
  }
  return poly;
}

function clipPolygon(poly, c) {
  if (!poly.length) return [];
  const output = [];
  for (let i = 0; i < poly.length; i++) {
    const s = poly[i];
    const e = poly[(i + 1) % poly.length];
    const sIn = isInside(s, c);
    const eIn = isInside(e, c);
    if (sIn && eIn) {
      output.push(e);
    } else if (sIn && !eIn) {
      output.push(intersectionOnBoundary(s, e, c));
    } else if (!sIn && eIn) {
      output.push(intersectionOnBoundary(s, e, c));
      output.push(e);
    }
  }
  return uniquePoints(output.filter(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
}

function intersectionOnBoundary(s, e, c) {
  const dx = e.x - s.x;
  const dy = e.y - s.y;
  const denom = c.a * dx + c.b * dy;
  if (Math.abs(denom) < EPS) return { ...s };
  const t = (c.rhs - c.a * s.x - c.b * s.y) / denom;
  return { x: s.x + t * dx, y: s.y + t * dy };
}

function isInside(p, c) {
  const lhs = c.a * p.x + c.b * p.y;
  return c.sense === "<=" ? lhs <= c.rhs + EPS : lhs >= c.rhs - EPS;
}

function computeVertices(constraints) {
  const vertices = [];
  for (let i = 0; i < constraints.length; i++) {
    for (let j = i + 1; j < constraints.length; j++) {
      const p = intersectLines(constraints[i], constraints[j]);
      if (p && constraints.every(c => isInside(p, c))) vertices.push(p);
    }
  }
  return uniquePoints(vertices);
}

function intersectLines(c1, c2) {
  const det = c1.a * c2.b - c2.a * c1.b;
  if (Math.abs(det) < EPS) return null;
  return {
    x: (c1.rhs * c2.b - c2.rhs * c1.b) / det,
    y: (c1.a * c2.rhs - c2.a * c1.rhs) / det
  };
}

function findUnboundedDirection(constraints, obj) {
  if (Math.abs(obj.c1) < EPS && Math.abs(obj.c2) < EPS) return null;
  const leq = constraints.map(toLeq);
  const dirs = [];
  dirs.push({ x: obj.c1, y: obj.c2 });
  dirs.push({ x: -obj.c1, y: -obj.c2 });
  dirs.push({ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 });
  for (const row of leq) {
    if (Math.hypot(row.a, row.b) > EPS) {
      dirs.push({ x: row.b, y: -row.a });
      dirs.push({ x: -row.b, y: row.a });
    }
  }
  for (const raw of dirs) {
    const n = Math.hypot(raw.x, raw.y);
    if (n < EPS) continue;
    const d = { x: raw.x / n, y: raw.y / n };
    const recessionFeasible = leq.every(row => row.a * d.x + row.b * d.y <= 1e-7);
    const improves = obj.c1 * d.x + obj.c2 * d.y > 1e-7;
    if (recessionFeasible && improves) return d;
  }
  return null;
}

function toLeq(c) {
  return c.sense === "<=" ? { a: c.a, b: c.b, rhs: c.rhs } : { a: -c.a, b: -c.b, rhs: -c.rhs };
}

function isBinding(c, p) {
  return Math.abs(c.a * p.x + c.b * p.y - c.rhs) < 1e-4;
}

function objectiveValue(p) {
  return state.obj.c1 * p.x + state.obj.c2 * p.y;
}

function renderPlot(a) {
  const svg = dom.plot;
  const box = svg.getBoundingClientRect();
  const width = Math.max(760, box.width || 900);
  const height = Math.max(540, box.height || 560);
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.innerHTML = "";
  const m = { left: 58, right: 24, top: 22, bottom: 52 };
  const plotW = width - m.left - m.right;
  const plotH = height - m.top - m.bottom;
  const xScale = x => m.left + ((x - state.plot.xmin) / (state.plot.xmax - state.plot.xmin)) * plotW;
  const yScale = y => m.top + ((state.plot.ymax - y) / (state.plot.ymax - state.plot.ymin)) * plotH;
  const pointStr = p => `${xScale(p.x)},${yScale(p.y)}`;

  const defs = el(svg, "defs");
  defs.innerHTML = `
    <marker id="arrowHead" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto" markerUnits="strokeWidth"><path d="M0,0 L0,6 L9,3 z" fill="#b42364"></path></marker>
    <marker id="purpleArrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto" markerUnits="strokeWidth"><path d="M0,0 L0,6 L9,3 z" fill="#7c3aed"></path></marker>`;

  drawGrid(svg, xScale, yScale, width, height, m);

  el(svg, "rect", {
    x: m.left, y: m.top, width: plotW, height: plotH, class: "display-boundary"
  });

  if (a.displayPoly.length >= 3 && Math.abs(polyArea(a.displayPoly)) > EPS) {
    el(svg, "polygon", { points: a.displayPoly.map(pointStr).join(" "), class: "feasible-poly" });
  }

  // Faint objective guide lines around the active alpha.
  const alphaCenter = Number(state.obj.alpha) || 0;
  const span = Math.max(100, Math.abs(Number(dom.alphaRange.max) - Number(dom.alphaRange.min)) || 1000);
  [-0.3, -0.15, 0.15, 0.3].forEach(frac => {
    const seg = boundarySegmentForLine({ a: state.obj.c1, b: state.obj.c2, rhs: alphaCenter + frac * span }, state.plot);
    if (seg) drawLine(svg, seg, xScale, yScale, "objective-guide");
  });

  // Constraints.
  for (const c of a.enabled) {
    const seg = boundarySegmentForLine(c, state.plot);
    if (!seg) continue;
    const cls = `constraint-line ${a.bindingAtBest?.some(b => b.id === c.id) ? "binding" : ""}`;
    drawLine(svg, seg, xScale, yScale, cls, c.color);
    drawConstraintLabel(svg, seg, c, xScale, yScale);
  }

  // Objective line.
  const objSeg = boundarySegmentForLine({ a: state.obj.c1, b: state.obj.c2, rhs: alphaCenter }, state.plot);
  if (objSeg) {
    drawLine(svg, objSeg, xScale, yScale, "objective-line");
    drawSmallLabel(svg, objSeg[1], `Z = ${fmt(alphaCenter)}`, xScale, yScale, "#b42364");
  }

  // Multiple-optimum edge.
  if (a.status === "multiple" && a.bestPoints.length >= 2) {
    const sorted = a.bestPoints.slice().sort((p, q) => p.x - q.x || p.y - q.y);
    for (let i = 0; i < sorted.length - 1; i++) {
      drawLine(svg, [sorted[i], sorted[i + 1]], xScale, yScale, "unbounded-ray", "#f59e0b");
    }
  }

  // Objective vector arrow.
  const anchor = chooseVectorAnchor(a);
  const cNorm = Math.hypot(state.obj.c1, state.obj.c2);
  if (cNorm > EPS) {
    const length = 0.16 * Math.min(state.plot.xmax - state.plot.xmin, state.plot.ymax - state.plot.ymin);
    const tip = { x: anchor.x + (state.obj.c1 / cNorm) * length, y: anchor.y + (state.obj.c2 / cNorm) * length };
    el(svg, "line", { x1: xScale(anchor.x), y1: yScale(anchor.y), x2: xScale(tip.x), y2: yScale(tip.y), class: "objective-vector", "marker-end": "url(#arrowHead)" });
    drawSmallLabel(svg, tip, "improving direction", xScale, yScale, "#b42364");
  }

  // Unbounded ray.
  if (a.status === "unbounded" && a.unboundedDirection) {
    const start = anchor;
    const length = 0.35 * Math.min(state.plot.xmax - state.plot.xmin, state.plot.ymax - state.plot.ymin);
    const end = { x: start.x + a.unboundedDirection.x * length, y: start.y + a.unboundedDirection.y * length };
    el(svg, "line", { x1: xScale(start.x), y1: yScale(start.y), x2: xScale(end.x), y2: yScale(end.y), class: "unbounded-ray", "marker-end": "url(#purpleArrow)" });
    drawSmallLabel(svg, end, "unbounded profit", xScale, yScale, "#7c3aed");
  }

  // Vertices.
  const bestSet = new Set(a.bestPoints.map(p => keyPoint(p)));
  for (const p of a.vertices) {
    if (!inPlot(p)) continue;
    const isBest = bestSet.has(keyPoint(p));
    const cls = `vertex ${isBest ? (a.status === "multiple" ? "multiple" : "optimal") : ""}`;
    el(svg, "circle", { cx: xScale(p.x), cy: yScale(p.y), r: isBest ? 7 : 5, class: cls });
    if (isBest) drawSmallLabel(svg, p, pointText(p), xScale, yScale, a.status === "multiple" ? "#92400e" : "#9d174d");
  }

  if (a.status === "infeasible") {
    el(svg, "text", { x: m.left + plotW / 2, y: m.top + plotH / 2, "text-anchor": "middle", class: "plot-label", fill: "#b42318" }, "No feasible region");
  }

  function drawGrid(svg, xScale, yScale, width, height, m) {
    const xStep = niceStep((state.plot.xmax - state.plot.xmin) / 8);
    const yStep = niceStep((state.plot.ymax - state.plot.ymin) / 8);
    for (let x = ceilToStep(state.plot.xmin, xStep); x <= state.plot.xmax + EPS; x += xStep) {
      const sx = xScale(x);
      el(svg, "line", { x1: sx, y1: m.top, x2: sx, y2: height - m.bottom, class: "grid-line" });
      el(svg, "text", { x: sx, y: height - m.bottom + 20, "text-anchor": "middle", class: "tick-label" }, fmtTick(x));
    }
    for (let y = ceilToStep(state.plot.ymin, yStep); y <= state.plot.ymax + EPS; y += yStep) {
      const sy = yScale(y);
      el(svg, "line", { x1: m.left, y1: sy, x2: width - m.right, y2: sy, class: "grid-line" });
      el(svg, "text", { x: m.left - 10, y: sy + 4, "text-anchor": "end", class: "tick-label" }, fmtTick(y));
    }
    el(svg, "line", { x1: m.left, y1: yScale(0), x2: width - m.right, y2: yScale(0), class: "axis-line" });
    el(svg, "line", { x1: xScale(0), y1: m.top, x2: xScale(0), y2: height - m.bottom, class: "axis-line" });
    el(svg, "text", { x: width - m.right, y: height - 12, "text-anchor": "end", class: "axis-label" }, "x₁: 6-oz glasses, 100s of cases");
    el(svg, "text", { x: 18, y: m.top + 8, class: "axis-label", transform: `rotate(-90 18 ${m.top + 8})` }, "x₂: 10-oz glasses, 100s of cases");
  }
}

function drawLine(svg, seg, xScale, yScale, className, stroke) {
  const attrs = { x1: xScale(seg[0].x), y1: yScale(seg[0].y), x2: xScale(seg[1].x), y2: yScale(seg[1].y), class: className };
  if (stroke) attrs.stroke = stroke;
  el(svg, "line", attrs);
}

function drawConstraintLabel(svg, seg, c, xScale, yScale) {
  const mid = { x: (seg[0].x + seg[1].x) / 2, y: (seg[0].y + seg[1].y) / 2 };
  const label = `${c.name}: ${constraintText(c, true)}`;
  drawSmallLabel(svg, mid, label, xScale, yScale, c.color);
}

function drawSmallLabel(svg, p, text, xScale, yScale, color = "#172033") {
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
  const x = xScale(p.x) + 7;
  const y = yScale(p.y) - 7;
  const approxWidth = Math.min(260, Math.max(54, text.length * 6.2));
  el(svg, "rect", { x: x - 4, y: y - 14, width: approxWidth, height: 20, rx: 6, class: "label-bg" });
  el(svg, "text", { x, y, class: "constraint-label", fill: color }, text);
}

function boundarySegmentForLine(c, box) {
  if (Math.abs(c.a) < EPS && Math.abs(c.b) < EPS) return null;
  const pts = [];
  if (Math.abs(c.b) > EPS) {
    pts.push({ x: box.xmin, y: (c.rhs - c.a * box.xmin) / c.b });
    pts.push({ x: box.xmax, y: (c.rhs - c.a * box.xmax) / c.b });
  }
  if (Math.abs(c.a) > EPS) {
    pts.push({ x: (c.rhs - c.b * box.ymin) / c.a, y: box.ymin });
    pts.push({ x: (c.rhs - c.b * box.ymax) / c.a, y: box.ymax });
  }
  const inside = pts.filter(p => p.x >= box.xmin - EPS && p.x <= box.xmax + EPS && p.y >= box.ymin - EPS && p.y <= box.ymax + EPS);
  const unique = uniquePoints(inside);
  if (unique.length >= 2) return [unique[0], unique[1]];
  return null;
}

function chooseVectorAnchor(a) {
  if (a.finiteOptimum) return a.bestPoints[0];
  if (a.displayPoly.length >= 3) return polygonCentroid(a.displayPoly);
  return { x: state.plot.xmin + 0.15 * (state.plot.xmax - state.plot.xmin), y: state.plot.ymin + 0.15 * (state.plot.ymax - state.plot.ymin) };
}

function animateSweep() {
  if (animationTimer) { stopAnimation(); return; }
  const min = Number(dom.alphaRange.min);
  const max = latestAnalysis?.finiteOptimum ? latestAnalysis.bestZ : Number(dom.alphaRange.max);
  let alpha = min;
  autoAlpha = false;
  dom.animateSweep.textContent = "Stop animation";
  animationTimer = setInterval(() => {
    alpha += (max - min) / 70;
    if (alpha >= max) {
      alpha = max;
      stopAnimation();
    }
    state.obj.alpha = alpha;
    syncObjectiveInputs();
    redraw();
  }, 40);
}

function stopAnimation() {
  if (animationTimer) clearInterval(animationTimer);
  animationTimer = null;
  if (dom.animateSweep) dom.animateSweep.textContent = "Animate sweep";
}

function autoScalePlot() {
  const pts = computeVertices(state.constraints.filter(c => c.enabled));
  let maxX = 10, maxY = 10;
  for (const p of pts) {
    if (Number.isFinite(p.x) && p.x >= 0) maxX = Math.max(maxX, p.x * 1.25);
    if (Number.isFinite(p.y) && p.y >= 0) maxY = Math.max(maxY, p.y * 1.25);
  }
  for (const c of state.constraints.filter(c => c.enabled)) {
    if (c.sense === "<=" && c.rhs > 0) {
      if (c.a > EPS) maxX = Math.max(maxX, (c.rhs / c.a) * 1.15);
      if (c.b > EPS) maxY = Math.max(maxY, (c.rhs / c.b) * 1.15);
    }
  }
  state.plot.xmin = 0;
  state.plot.ymin = 0;
  state.plot.xmax = Math.ceil(Math.min(Math.max(maxX, 6), 100));
  state.plot.ymax = Math.ceil(Math.min(Math.max(maxY, 6), 100));
}

function constraintText(c, short = false) {
  const a = coefficientTerm(c.a, "x₁", true);
  const b = coefficientTerm(c.b, "x₂", false);
  const lhs = `${a}${b}`.trim() || "0";
  return `${lhs} ${constraintSymbol(c.sense)} ${fmt(c.rhs)}`;
}

function coefficientTerm(value, variable, first) {
  if (Math.abs(value) < EPS) return "";
  const sign = value < 0 ? (first ? "-" : " - ") : (first ? "" : " + ");
  const abs = Math.abs(value);
  const coeff = Math.abs(abs - 1) < EPS ? "" : fmt(abs);
  return `${sign}${coeff}${variable}`;
}

function constraintSymbol(sense) {
  return sense === "<=" ? "≤" : "≥";
}

function isZeroConstraint(c) {
  return Math.abs(c.a) < EPS && Math.abs(c.b) < EPS;
}

function uniquePoints(points, tol = 1e-5) {
  const out = [];
  for (const p of points) {
    if (!out.some(q => Math.abs(q.x - p.x) <= tol && Math.abs(q.y - p.y) <= tol)) out.push({ x: p.x, y: p.y });
  }
  return out;
}

function keyPoint(p) {
  return `${Math.round(p.x * 10000) / 10000},${Math.round(p.y * 10000) / 10000}`;
}

function pointText(p) {
  return `(${fmt(p.x)}, ${fmt(p.y)})`;
}

function polyArea(poly) {
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area / 2;
}

function polygonCentroid(poly) {
  if (!poly.length) return { x: 0, y: 0 };
  let x = 0, y = 0;
  poly.forEach(p => { x += p.x; y += p.y; });
  return { x: x / poly.length, y: y / poly.length };
}

function inPlot(p) {
  return p.x >= state.plot.xmin - EPS && p.x <= state.plot.xmax + EPS && p.y >= state.plot.ymin - EPS && p.y <= state.plot.ymax + EPS;
}

function niceStep(raw) {
  const pow = Math.pow(10, Math.floor(Math.log10(raw || 1)));
  const scaled = raw / pow;
  if (scaled <= 1) return pow;
  if (scaled <= 2) return 2 * pow;
  if (scaled <= 5) return 5 * pow;
  return 10 * pow;
}

function ceilToStep(value, step) {
  return Math.ceil(value / step) * step;
}

function fmtTick(v) {
  return Math.abs(v) < EPS ? "0" : fmt(v);
}

function fmt(v) {
  if (!Number.isFinite(v)) return "—";
  const rounded = Math.abs(v) < 1e-9 ? 0 : v;
  if (Math.abs(rounded) >= 1000) return rounded.toFixed(0);
  if (Math.abs(rounded - Math.round(rounded)) < 1e-6) return String(Math.round(rounded));
  return rounded.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

function roundForInput(v) {
  if (!Number.isFinite(v)) return 0;
  return Math.round(v * 1000) / 1000;
}

function finiteNumber(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function el(parent, tag, attrs = {}, text = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== null && v !== undefined) node.setAttribute(k, v);
  }
  if (text !== null) node.textContent = text;
  parent.appendChild(node);
  return node;
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function escapeAttr(s) {
  return escapeHtml(s).replace(/`/g, "&#96;");
}
