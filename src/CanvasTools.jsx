import React from 'react'
import { Copy, Expand, Group, Lock, LockOpen, Scan, Shrink, Trash2, X } from 'lucide-react'
import { canvasPresets, canvasColor, defaultCanvasColor } from '../server/canvas-colors.js'

function EdgeTools({ edge, updateEdge }) {
  const start = edge.fromEnd === 'arrow'
  const end = edge.toEnd !== 'none'
  const direction = start ? (end ? 'both' : 'backward') : end ? 'forward' : 'none'
  const color = canvasColor(edge.color)
  const custom = color && edge.color.startsWith('#')
  return (
    <>
      <select
        aria-label="Connection direction"
        value={direction}
        onChange={(e) => {
          const next = e.target.value
          updateEdge({
            fromEnd: ['backward', 'both'].includes(next) ? 'arrow' : 'none',
            toEnd: ['forward', 'both'].includes(next) ? 'arrow' : 'none',
          })
        }}
      >
        <option value="forward">→ Forward</option>
        <option value="backward">← Reverse</option>
        <option value="both">↔ Both ways</option>
        <option value="none">— No arrows</option>
      </select>
      <select
        aria-label="Connection color"
        value={custom ? 'custom' : color ? edge.color : ''}
        onChange={(e) => updateEdge({ color: e.target.value || undefined })}
      >
        <option value="">Default color</option>
        {canvasPresets.map(({ name }, i) => (
          <option value={i + 1} key={name}>
            {name}
          </option>
        ))}
        {custom && (
          <option disabled value="custom">
            {color}
          </option>
        )}
      </select>
      <input
        type="color"
        aria-label="Custom connection color"
        title="Custom connection color"
        key={color}
        defaultValue={color || defaultCanvasColor}
        ref={(element) => {
          // Native change fires when the picker commits, not on each live color preview.
          if (element) element.onchange = (e) => updateEdge({ color: e.target.value })
        }}
      />
    </>
  )
}

export function CanvasTools({
  fullscreen,
  toggleFullscreen,
  readOnly,
  toggleLock,
  disabled,
  snap,
  setSnap,
  count,
  edge,
  updateEdge,
  group,
  remove,
  copy,
  arrange,
  fit,
  clear,
}) {
  return (
    <div className="canvas-tools row" role="group" aria-label="Canvas tools">
      <fieldset disabled={disabled} className="row canvas-actions">
        {edge && !readOnly ? (
          <EdgeTools edge={edge} updateEdge={updateEdge} />
        ) : (
          <>
            {count > 0 && (
              <>
                <small aria-live="polite">{count} selected</small>
                <button aria-label="Zoom to selection" title="Zoom to selection (Shift+2)" onClick={fit}>
                  <Scan />
                </button>
              </>
            )}
            {!readOnly && (
              <>
                {count > 1 && (
                  <select aria-label="Arrange selection" value="" onChange={(e) => arrange(e.target.value)}>
                    <option value="" disabled>
                      Arrange
                    </option>
                    <optgroup label="Align">
                      {['Left', 'Center', 'Right', 'Top', 'Middle', 'Bottom'].map((name) => (
                        <option value={name.toLowerCase()} key={name}>
                          {name}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Equal spacing" disabled={count < 3}>
                      <option value="horizontal">Horizontal</option>
                      <option value="vertical">Vertical</option>
                    </optgroup>
                  </select>
                )}
                <button
                  title={count ? 'Group selected nodes' : 'Create an empty group'}
                  onClick={(e) => group(e.currentTarget)}
                >
                  <Group />
                  Group
                </button>
                {count > 0 && (
                  <button aria-label="Duplicate selection" title="Duplicate (Ctrl/⌘ D)" onClick={copy}>
                    <Copy />
                  </button>
                )}
              </>
            )}
          </>
        )}
        {(!!count || edge) && (
          <>
            {!readOnly && (
              <button
                className="danger"
                title="Delete selection"
                aria-label="Delete selection"
                onClick={remove}
              >
                <Trash2 />
              </button>
            )}
            <button aria-label="Clear selection" title="Clear selection (Esc)" onClick={clear}>
              <X />
            </button>
          </>
        )}
        {!readOnly && (
          <select
            aria-label="Snap"
            title="Hold Space while dragging to bypass snapping"
            value={snap}
            onChange={(e) => setSnap(e.target.value)}
          >
            <option value="">Snap off</option>
            <option value="grid">Snap to grid</option>
            <option value="objects">Snap to cards</option>
          </select>
        )}
        {!count && !edge && (
          <small>
            {!readOnly && 'Shift + drag to select · '}Scroll to zoom · Middle drag or Space + drag to pan
          </small>
        )}
      </fieldset>
      <button
        disabled={disabled}
        aria-label="Read-only"
        aria-pressed={readOnly}
        title="Toggle read-only mode"
        onClick={toggleLock}
      >
        {readOnly ? <Lock /> : <LockOpen />}
        {readOnly ? 'Read-only' : 'Editing'}
      </button>
      <button
        aria-label="Fullscreen"
        aria-pressed={fullscreen}
        title={fullscreen ? 'Exit fullscreen (Esc)' : 'Enter fullscreen'}
        onClick={toggleFullscreen}
      >
        {fullscreen ? <Shrink /> : <Expand />}
      </button>
    </div>
  )
}
