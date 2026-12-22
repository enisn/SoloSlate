import assert from 'node:assert/strict'
import test from 'node:test'
import { arrange, duplicate, snapDelta, translate, withContents } from '../src/canvas-geometry.js'

const group = { id: 'outer', type: 'group', x: -20, y: -100, width: 500, height: 460 }
const nested = { ...group, id: 'inner', x: 0, y: 0, width: 200, height: 200 }
const node = { id: 'a', type: 'text', text: 'Alpha', x: 10, y: 20, width: 100, height: 90 }
const other = { ...node, id: 'b', x: 430, y: 130 }
const nodes = [group, nested, node, other]

test('a group moves nested selections once and leaves partial overlaps behind', () => {
  const selected = new Set(['outer', 'inner', 'a'])
  const ids = withContents(nodes, selected)
  assert.deepEqual([...ids], ['outer', 'inner', 'a'])
  assert.deepEqual(
    translate(nodes, ids, 20, -10).map((n) => n.x),
    [0, 20, 30, 430],
  )
  assert.deepEqual(
    arrange(nodes, new Set([...selected, 'b']), 'right').map((n) => n.x),
    [30, 50, 60, 430],
  )
  assert.equal(node.x, 10)
})

test('group copies keep only the internal edges, with fresh endpoints', () => {
  const edges = [
    { id: 'internal', fromNode: 'inner', toNode: 'a', label: 'Nested', fromEnd: 'arrow', color: '3' },
    { id: 'external', fromNode: 'a', toNode: 'b' },
  ]
  let i = 0
  const copy = duplicate({ nodes, edges }, new Set(['outer']), () => String(++i), 25, 35)
  assert.equal(copy.data.nodes.length, 7)
  assert.deepEqual(copy.selected, new Set(['1']))
  assert.deepEqual(copy.data.edges, [...edges, { ...edges[0], id: '4', fromNode: '2', toNode: '3' }])
})

test('vertical spacing and center alignment respect different card sizes and file order', () => {
  const items = [other, node, { ...node, id: 'c', x: 290, y: 410, height: 80, width: 80 }]
  const ids = new Set(items.map((n) => n.id))
  assert.deepEqual(
    arrange(items, ids, 'vertical').map((n) => n.y),
    [215, 20, 410],
  )
  assert.deepEqual(
    arrange(items, ids, 'center').map((n) => n.x),
    [220, 220, 230],
  )
})

test('snap uses the moving corner, integer coordinates and a screen-space threshold', () => {
  assert.deepEqual(snapDelta(node, 'se', 8, 9, 'grid', [], 1), [10, 10])
  assert.deepEqual(snapDelta(node, 'nw', -19, 9, 'grid', [], 1), [-10, 0])
  assert.deepEqual(snapDelta(node, null, 327, 13, 'objects', [other], 1), [327, 13])
  assert.deepEqual(snapDelta(node, null, 327, 13, 'objects', [other], 0.5), [320, 20])
})
