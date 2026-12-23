const preparedLookups = new WeakMap();

// Keep only real trie nodes whose subtrees contain one of the displayed rows.
export function displayedTrie(data, rows) {
  let lookup = preparedLookups.get(data);
  if (!lookup) {
    lookup = {
      ids: new Map(data.normalizedRows.map((row) => [row.source.sku, row.id])),
      nodes: new Map(data.trie.nodes.map((node) => [node.id, node])),
    };
    preparedLookups.set(data, lookup);
  }
  const ids = new Set(rows.map((row) => lookup.ids.get(row.sku)).filter((id) => id !== undefined));
  const { nodes } = lookup;
  const visit = (node) => {
    const count = node.rowIds.reduce((sum, id) => sum + Number(ids.has(id)), 0);
    if (!count && node.id !== 0) return null;
    const children = [...node.childIds.values()].map((id) => visit(nodes.get(id))).filter(Boolean);
    return { node, count, children };
  };
  return visit(nodes.get(0));
}

export function createVisualizer(store, elements, getRows) {
  const { toggle, panel, canvas, scroll, status, select, detail, zoomIn, zoomOut, zoomReset, zoomLabel } = elements;
  let points = [];
  let selected = null;
  let zoom = 1, width = 0, height = 0, drag = null, dragged = false;
  const colors = ["#708195", "#a47839", "#4d7667", "#ad654e", "#647da0", "#9d7192", "#718652", "#b38452", "#667a95", "#a76162"];

  function describe(point) {
    if (!point) {
      detail.textContent = "No displayed products to inspect.";
      return;
    }
    const { node, count } = point.item;
    detail.textContent = node.id === 0
      ? `Root: ${count} displayed ${count === 1 ? "product" : "products"}.`
      : `${node.fieldName}: ${String(node.key)} — ${count} displayed ${count === 1 ? "product" : "products"} in this branch.`;
  }

  function choose(id) {
    selected = id;
    select.value = String(id);
    describe(points.find((point) => point.item.node.id === id));
    draw();
  }

  function draw() {
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.font = "12px sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#526276";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("ROOT", 45, 20);
    store.schema.fields.forEach((field, index) => ctx.fillText(field.name.toUpperCase(), 45 + (index + 1) * 190, 20));
    ctx.font = "12px sans-serif";
    for (const point of points) {
      if (!point.parent) continue;
      ctx.beginPath();
      ctx.moveTo(point.parent.x, point.parent.y);
      ctx.lineTo(point.x, point.y);
      ctx.strokeStyle = "#b6c0c5";
      ctx.stroke();
    }
    for (const point of points) {
      const { node } = point.item;
      ctx.beginPath();
      ctx.arc(point.x, point.y, node.id === selected ? 8 : 6, 0, Math.PI * 2);
      ctx.fillStyle = colors[Math.min(node.level, colors.length - 1)];
      ctx.fill();
      if (node.id === selected) {
        ctx.strokeStyle = "#11263d";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.lineWidth = 1;
      }
      const label = node.id === 0 ? "root" : String(node.key);
      ctx.fillStyle = "#11263d";
      ctx.fillText(label.length > 21 ? `${label.slice(0, 20)}…` : label, point.x + 10, point.y - 10);
    }
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = `${width * zoom}px`;
    canvas.style.height = `${height * zoom}px`;
    canvas.width = Math.round(width * zoom * dpr);
    canvas.height = Math.round(height * zoom * dpr);
    zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
    zoomOut.disabled = zoom <= 0.5;
    zoomIn.disabled = zoom >= 2;
    draw();
  }

  function setZoom(next) {
    const previous = zoom;
    zoom = Math.max(0.5, Math.min(2, next));
    const centerX = (scroll.scrollLeft + scroll.clientWidth / 2) / previous;
    const centerY = (scroll.scrollTop + scroll.clientHeight / 2) / previous;
    resizeCanvas();
    scroll.scrollLeft = centerX * zoom - scroll.clientWidth / 2;
    scroll.scrollTop = centerY * zoom - scroll.clientHeight / 2;
  }

  function render(rows) {
    const tree = displayedTrie(store.getPreparedData(), rows);
    points = [];
    let leaf = 0;
    const layout = (item, depth, parent) => {
      const point = { item, x: 45 + depth * 190, y: 0, parent };
      points.push(point);
      const children = item.children.map((child) => layout(child, depth + 1, point));
      point.y = children.length ? (children[0].y + children[children.length - 1].y) / 2 : 70 + leaf++ * 52;
      return point;
    };
    layout(tree, 0, null);
    width = Math.max(400, 220 + store.schema.fields.length * 190);
    height = Math.max(150, 110 + leaf * 52);
    select.replaceChildren(...points.map(({ item }) => {
      const option = document.createElement("option");
      option.value = String(item.node.id);
      option.textContent = item.node.id === 0 ? "Root" : `${item.node.fieldName}: ${String(item.node.key)} (${item.count})`;
      return option;
    }));
    status.textContent = `${rows.length} displayed ${rows.length === 1 ? "product" : "products"} · ${points.length - 1} trie nodes shown`;
    selected = points.some((point) => point.item.node.id === selected) ? selected : 0;
    resizeCanvas();
    choose(selected);
  }

  function open(rows) {
    panel.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    toggle.textContent = "Close visualizer";
    render(rows);
  }
  toggle.addEventListener("click", () => {
    if (panel.hidden) open(getRows());
    else {
      panel.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
      toggle.textContent = "Open visualizer";
    }
  });
  select.addEventListener("change", () => choose(Number(select.value)));
  zoomIn.addEventListener("click", () => setZoom(Math.round((zoom + 0.25) * 100) / 100));
  zoomOut.addEventListener("click", () => setZoom(Math.round((zoom - 0.25) * 100) / 100));
  zoomReset.addEventListener("click", () => setZoom(1));
  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    dragged = false;
    drag = { x: event.clientX, y: event.clientY, left: scroll.scrollLeft, top: scroll.scrollTop };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) > 3) dragged = true;
    if (dragged) {
      scroll.scrollLeft = drag.left - dx;
      scroll.scrollTop = drag.top - dy;
    }
  });
  canvas.addEventListener("pointerup", () => { drag = null; });
  canvas.addEventListener("pointercancel", () => { drag = null; });
  canvas.addEventListener("click", (event) => {
    if (dragged) return;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / zoom, y = (event.clientY - rect.top) / zoom;
    const point = points.find((p) => Math.hypot(p.x - x, p.y - y) <= 14);
    if (point) choose(point.item.node.id);
  });
  return { open, render, isOpen: () => !panel.hidden };
}
