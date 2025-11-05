class Graph {
  constructor() { this.adj = new Map(); }

  addUser(u) {
    if (!u) return false;
    if (!this.adj.has(u)) this.adj.set(u, new Set());
    return true;
  }

  addEdge(a, b) {
    if (!a || !b || a === b) return false;
    this.addUser(a); this.addUser(b);
    this.adj.get(a).add(b);
    this.adj.get(b).add(a);
    return true;
  }

  users() { return [...this.adj.keys()].sort(); }
  neighbors(u) { return this.adj.get(u) ? new Set(this.adj.get(u)) : new Set(); }

  recommend(target, { useJaccard = false } = {}) {
    if (!this.adj.has(target)) return [];

    const visited = new Set([target]);
    const dist = new Map([[target, 0]]);
    const q = [target];
    let qi = 0;

    while (qi < q.length) {
      const u = q[qi++];
      const d = dist.get(u);
      if (d === 2) continue;
      for (const v of this.adj.get(u)) {
        if (!visited.has(v)) {
          visited.add(v);
          dist.set(v, d + 1);
          q.push(v);
        }
      }
    }

    const targetFriends = this.neighbors(target);
    const candidates = [...dist.entries()]
      .filter(([u, d]) => d === 2 && !targetFriends.has(u))
      .map(([u]) => u);

    const results = candidates.map((cand) => {
      const candFriends = this.neighbors(cand);
      const mutual = intersectionCount(targetFriends, candFriends);
      const jaccard = jaccardSimilarity(targetFriends, candFriends);
      return { user: cand, mutualCount: mutual, jaccard };
    });

    results.sort((a, b) => {
      if (useJaccard) {
        if (b.jaccard !== a.jaccard) return b.jaccard - a.jaccard;
        if (b.mutualCount !== a.mutualCount) return b.mutualCount - a.mutualCount;
      } else {
        if (b.mutualCount !== a.mutualCount) return b.mutualCount - a.mutualCount;
        if (b.jaccard !== a.jaccard) return b.jaccard - a.jaccard;
      }
      return a.user.localeCompare(b.user);
    });

    return results;
  }
}

function intersectionCount(aSet, bSet) {
  let c = 0;
  for (const x of aSet) if (bSet.has(x)) c++;
  return c;
}
function jaccardSimilarity(aSet, bSet) {
  const inter = intersectionCount(aSet, bSet);
  const union = aSet.size + bSet.size - inter || 1;
  return inter / union;
}

const SAMPLE_EDGES = [
  ["Alice","Bob"],["Alice","Cara"],["Bob","Dan"],["Bob","Eve"],
  ["Cara","Fay"],["Cara","Eve"],["Dan","Gus"],["Eve","Hana"],
  ["Fay","Ira"],["Gus","Jin"],["Hana","Ira"],["Jin","Kia"],
  ["Liam","Mia"],["Mia","Nia"],["Nia","Omar"],["Omar","Bob"]
];

const g = new Graph();

const userName = document.getElementById("userName");
const u1 = document.getElementById("u1");
const u2 = document.getElementById("u2");
const addUserBtn = document.getElementById("addUserBtn");
const addEdgeBtn = document.getElementById("addEdgeBtn");
const targetUserSel = document.getElementById("targetUser");
const recommendBtn = document.getElementById("recommendBtn");
const useJaccardChk = document.getElementById("useJaccard");
const output = document.getElementById("output");
const resetBtn = document.getElementById("resetBtn");
const clearBtn = document.getElementById("clearBtn");
const svg = document.getElementById("graphView");

resetSample();
renderSelect();
renderOutput([], null);
drawGraph();

addUserBtn.onclick = () => {
  const name = clean(userName.value);
  if (!name) return;
  g.addUser(name);
  userName.value = "";
  renderSelect();
  drawGraph();
};

addEdgeBtn.onclick = () => {
  const A = clean(u1.value), B = clean(u2.value);
  if (!A || !B) return;
  g.addEdge(A, B);
  u1.value = ""; u2.value = "";
  renderSelect();
  drawGraph();
};

recommendBtn.onclick = () => {
  const target = targetUserSel.value;
  const res = g.recommend(target, { useJaccard: useJaccardChk.checked });
  renderOutput(res, target);
  highlightActiveNode(target);
};

resetBtn.onclick = () => {
  resetSample();
  renderSelect();
  renderOutput([], null);
  drawGraph();
};

clearBtn.onclick = () => {
  g.adj.clear();
  renderSelect();
  renderOutput([], null);
  drawGraph();
};

targetUserSel.onchange = () => {
  highlightActiveNode(targetUserSel.value);
};

function clean(s) { return (s || "").trim(); }

function resetSample() {
  g.adj.clear();
  for (const [a, b] of SAMPLE_EDGES) g.addEdge(a, b);
}

function renderSelect() {
  const users = g.users();
  targetUserSel.innerHTML = users.map(u => `<option>${u}</option>`).join("");
}

function renderOutput(results, target) {
  if (!target || !g.adj.has(target)) {
    output.innerHTML = "Select a valid user.";
    return;
  }

  const lines = [];
  lines.push(`Target: ${target}`);
  lines.push(`Friends: [${[...g.neighbors(target)].join(", ")}]`);

  if (!results.length) {
    lines.push("Recommendations: (none at distance 2)");
  } else {
    lines.push("Recommendations (user | mutual-friends | jaccard):");
    for (const r of results) {
      const mutualNames = [...g.neighbors(target)]
        .filter(n => g.neighbors(r.user).has(n));
      lines.push(`- ${r.user} | ${r.mutualCount} | ${r.jaccard.toFixed(3)}  [mutual: ${mutualNames.join(", ")}]`);
    }
  }
  output.textContent = lines.join("\n");
}

function drawGraph() {
  svg.innerHTML = "";
  const users = g.users();
  const n = users.length;
  const center = { x: svg.clientWidth / 2, y: svg.clientHeight / 2 };
  const radius = Math.min(center.x, center.y) - 40;
  const pos = new Map();

  users.forEach((u, i) => {
    const theta = (2 * Math.PI * i) / Math.max(1, n);
    pos.set(u, {
      x: center.x + radius * Math.cos(theta),
      y: center.y + radius * Math.sin(theta),
    });
  });

  for (const u of users) {
    for (const v of g.neighbors(u)) {
      if (u < v) {
        const a = pos.get(u), b = pos.get(v);
        const line = lineEl(a.x, a.y, b.x, b.y);
        line.classList.add("link");
        svg.appendChild(line);
      }
    }
  }

  for (const u of users) {
    const { x, y } = pos.get(u);
    const node = circleEl(x, y, 16);
    node.classList.add("node");
    node.dataset.name = u;
    node.onclick = () => {
      selectValue(targetUserSel, u);
      const res = g.recommend(u, { useJaccard: useJaccardChk.checked });
      renderOutput(res, u);
      highlightActiveNode(u);
    };
    const label = textEl(x, y, u);
    label.classList.add("node-label");
    svg.appendChild(node);
    svg.appendChild(label);
  }

  highlightActiveNode(targetUserSel.value);
}

function highlightActiveNode(name) {
  [...svg.querySelectorAll(".node")].forEach(n => n.classList.remove("active", "highlight"));
  [...svg.querySelectorAll(".link")].forEach(l => l.classList.remove("highlight"));

  if (!name) return;

  const node = [...svg.querySelectorAll(".node")].find(n => n.dataset.name === name);
  if (node) node.classList.add("active");

  const neighbors = g.neighbors(name);
  neighbors.forEach(f => {
    const friendNode = [...svg.querySelectorAll(".node")].find(n => n.dataset.name === f);
    if (friendNode) friendNode.classList.add("highlight");
  });
}

function selectValue(sel, val) {
  const idx = [...sel.options].findIndex(o => o.value === val);
  if (idx >= 0) sel.selectedIndex = idx;
}

function lineEl(x1, y1, x2, y2) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "line");
  el.setAttribute("x1", x1); el.setAttribute("y1", y1);
  el.setAttribute("x2", x2); el.setAttribute("y2", y2);
  return el;
}
function circleEl(cx, cy, r) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  el.setAttribute("cx", cx); el.setAttribute("cy", cy);
  el.setAttribute("r", r);
  return el;
}
function textEl(x, y, text) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "text");
  el.setAttribute("x", x); el.setAttribute("y", y);
  el.textContent = text;
  return el;
}
