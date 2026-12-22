import test from 'node:test'
import assert from 'node:assert/strict'
import { canvasColor } from '../server/canvas-colors.js'
import { canvasView } from '../server/snapshot-views.js'

test('canvas colors resolve preset strings and preserve six-digit hex values', () => {
  const expected = ['#d25555', '#d67f32', '#b5961a', '#289664', '#2a99aa', '#9953cc']
  expected.forEach((hex, i) => assert.equal(canvasColor(String(i + 1)), hex))
  for (const hex of ['#000000', '#AbC123', '#FFFFFF']) assert.equal(canvasColor(hex), hex)
})

test('canvas colors reject malformed and non-string values without coercion', () => {
  for (const value of [
    undefined, null, 1, ['1'], {}, '', '0', '7', '01', ' 1', '1\n', 'red', '#abc',
    '#12345g', '123456', '#12345678', '#123456;', 'url(#arrow)', '#123456;display:none',
  ]) assert.equal(canvasColor(value), undefined)
})

test('canvas snapshots use the shared palette, with the original fallback for invalid colors', () => {
  const node = { type: 'text', x: 0, y: 0, width: 100, height: 80, text: 'Test' }
  const { html } = canvasView({
    nodes: [
      { ...node, id: 'a', color: '4' },
      { ...node, id: 'b', x: 200, color: '#123456;display:none' },
    ],
    edges: [{ id: 'ab', fromNode: 'a', toNode: 'b', color: '#AbC123' }],
  })
  assert.match(html, /--color:#289664/)
  assert.match(html, /--color:#8176db/)
  assert.match(html, /stroke="#AbC123"/)
  assert.doesNotMatch(html, /display:none/)
})
