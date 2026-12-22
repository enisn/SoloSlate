// Shared by the live canvas and snapshot renderer. Keep this module browser-safe.
export const defaultCanvasColor = '#8176db'
export const canvasPresets = [
  { name: 'Red', hex: '#d25555' },
  { name: 'Orange', hex: '#d67f32' },
  { name: 'Yellow', hex: '#b5961a' },
  { name: 'Green', hex: '#289664' },
  { name: 'Cyan', hex: '#2a99aa' },
  { name: 'Purple', hex: '#9953cc' },
]
export const hexPattern = '#[0-9a-fA-F]{6}'
const hex = new RegExp('^' + hexPattern + '$')

export function canvasColor(value) {
  if (typeof value !== 'string') return
  if (hex.test(value)) return value
  if (/^[1-6]$/.test(value)) return canvasPresets[Number(value) - 1].hex
}
