// JSON Canvas has no membership list. Resolve containment once at the start of a gesture.
export function contains(box, node) {
  return (
    node.x >= box.x &&
    node.y >= box.y &&
    node.x + node.width <= box.x + box.width &&
    node.y + node.height <= box.y + box.height
  )
}

export function bounds(nodes) {
  const x = Math.min(...nodes.map((n) => n.x))
  const y = Math.min(...nodes.map((n) => n.y))
  return {
    x,
    y,
    width: Math.max(...nodes.map((n) => n.x + n.width)) - x,
    height: Math.max(...nodes.map((n) => n.y + n.height)) - y,
  }
}

export function withContents(nodes, selection) {
  const groups = nodes.filter((n) => selection.has(n.id) && n.type === 'group')
  return new Set(
    nodes.filter((n) => selection.has(n.id) || groups.some((g) => contains(g, n))).map((n) => n.id),
  )
}

export function translate(nodes, ids, dx, dy) {
  return nodes.map((n) => (ids.has(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n))
}

export function duplicate(data, selection, uid, dx, dy) {
  const ids = withContents(data.nodes, selection)
  const keys = new Map([...ids].map((id) => [id, uid()]))
  const copies = data.nodes
    .filter((n) => ids.has(n.id))
    .map((n) => ({
      ...n,
      id: keys.get(n.id),
      x: n.x + dx,
      y: n.y + dy,
    }))
  const edges = data.edges
    .filter((e) => ids.has(e.fromNode) && ids.has(e.toNode))
    .map((e) => ({
      ...e,
      id: uid(),
      fromNode: keys.get(e.fromNode),
      toNode: keys.get(e.toNode),
    }))
  return {
    data: { ...data, nodes: [...data.nodes, ...copies], edges: [...data.edges, ...edges] },
    selected: new Set([...selection].map((id) => keys.get(id))),
  }
}

// Treat a selected group as a unit. Nested items and overlapping groups move at most once.
export function arrange(nodes, selection, action) {
  const chosen = nodes.filter((n) => selection.has(n.id))
  const groups = chosen.filter((n) => n.type === 'group')
  const roots = chosen.filter(
    (n) =>
      !groups.some(
        (g) =>
          g !== n &&
          contains(g, n) &&
          (n.type !== 'group' || !contains(n, g) || groups.indexOf(g) < groups.indexOf(n)),
      ),
  )
  if (roots.length < 2) return nodes
  const box = bounds(roots)
  const horizontal = ['left', 'center', 'right', 'horizontal'].includes(action)
  const axis = horizontal ? 'x' : 'y'
  const size = horizontal ? 'width' : 'height'
  const offsets = new Map()
  const spread = action === 'horizontal' || action === 'vertical'
  const ratio = { left: 0, top: 0, center: 0.5, middle: 0.5, right: 1, bottom: 1 }[action]
  if (spread) roots.sort((a, b) => a[axis] - b[axis])
  const gap = (box[size] - roots.reduce((sum, n) => sum + n[size], 0)) / (roots.length - 1)
  let cursor = box[axis]
  for (const n of roots) {
    const dest = spread ? cursor : box[axis] + (box[size] - n[size]) * ratio
    offsets.set(n.id, Math.round(dest) - n[axis])
    cursor += n[size] + gap
  }
  const movingGroups = roots.filter((n) => n.type === 'group')
  return nodes.map((n) => {
    const owner = offsets.has(n.id) ? n : movingGroups.find((g) => contains(g, n))
    return owner ? { ...n, [axis]: n[axis] + offsets.get(owner.id) } : n
  })
}

// Snap only the moving edge on resize, preserving the opposite corner.
export function snapDelta(node, corner, dx, dy, mode, others, zoom) {
  function snap(axis, size, delta, negative) {
    const start = node[axis] + delta
    const anchors = corner
      ? [negative ? start : start + node[size]]
      : [start, start + node[size] / 2, start + node[size]]
    if (mode === 'grid') return delta + Math.round(anchors[0] / 20) * 20 - anchors[0]
    let best = Infinity
    for (const other of others) {
      for (const ratio of [0, 0.5, 1]) {
        const point = other[axis] + ratio * other[size]
        for (const a of anchors) if (Math.abs(point - a) < Math.abs(best)) best = point - a
      }
    }
    return Math.abs(best) * zoom <= 6 ? delta + Math.round(best) : delta
  }
  return [snap('x', 'width', dx, corner?.endsWith('w')), snap('y', 'height', dy, corner?.startsWith('n'))]
}
