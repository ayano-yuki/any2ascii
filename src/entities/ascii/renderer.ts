import { BACKGROUND, CELL_HEIGHT, CELL_WIDTH, linesOf, type AsciiFrame } from './engine'

export function render(frame: AsciiFrame, canvas: HTMLCanvasElement, ink: string, transparent = false) {
  const width = frame.columns * CELL_WIDTH, height = frame.rows * CELL_HEIGHT
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
  const ctx = canvas.getContext('2d')!
  if (transparent) ctx.clearRect(0, 0, width, height)
  else {
    ctx.fillStyle = BACKGROUND
    ctx.fillRect(0, 0, width, height)
  }
  ctx.fillStyle = ink
  const bold = !!(frame.tones || frame.colors)
  ctx.font = bold ? 'bold 20px monospace' : '16px monospace'
  ctx.textBaseline = 'alphabetic'
  if (!frame.colors && !frame.tones && frame.glyphs.every(glyph => /^[ -~]$/.test(glyph))) {
    ctx.save()
    ctx.scale(CELL_WIDTH / ctx.measureText('M').width, 1)
    linesOf(frame).forEach((line, row) => ctx.fillText(line, 0, row * CELL_HEIGHT + 14))
    ctx.restore()
    return
  }
  for (let i = 0; i < frame.indices.length; i++) {
    const glyph = frame.glyphs[frame.indices[i]]
    if (glyph === ' ') continue
    if (frame.tones) ctx.globalAlpha = frame.tones[i] / 255
    if (frame.colors) ctx.fillStyle = colorAt(frame.colors, i)
    ctx.fillText(glyph, (i % frame.columns) * CELL_WIDTH, Math.floor(i / frame.columns) * CELL_HEIGHT + (bold ? 15 : 14), CELL_WIDTH)
  }
  ctx.globalAlpha = 1
}

function colorAt(colors: Uint8Array, i: number) {
  return `rgb(${colors[i * 3]},${colors[i * 3 + 1]},${colors[i * 3 + 2]})`
}

const escapeXml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export function renderSvg(frame: AsciiFrame, ink: string) {
  const width = frame.columns * CELL_WIDTH, height = frame.rows * CELL_HEIGHT
  const bold = !!(frame.tones || frame.colors)
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${BACKGROUND}"/><g font-family="monospace" font-size="${bold ? 20 : 16}" font-weight="${bold ? 700 : 400}" fill="${ink}" xml:space="preserve">`]
  for (let i = 0; i < frame.indices.length; i++) {
    const glyph = frame.glyphs[frame.indices[i]]
    if (glyph === ' ') continue
    const opacity = frame.tones ? ` opacity="${(frame.tones[i] / 255).toFixed(3)}"` : ''
    const fill = frame.colors ? ` fill="${colorAt(frame.colors, i)}"` : ''
    parts.push(`<text x="${i % frame.columns * CELL_WIDTH}" y="${Math.floor(i / frame.columns) * CELL_HEIGHT + (bold ? 15 : 14)}" textLength="${CELL_WIDTH}" lengthAdjust="spacingAndGlyphs"${fill}${opacity}>${escapeXml(glyph)}</text>`)
  }
  return parts.join('') + '</g></svg>'
}
