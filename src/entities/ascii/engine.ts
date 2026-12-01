export const modes = ['Classic ASCII', 'Color ASCII', 'Edge ASCII', 'Braille', 'Block', 'Binary', 'Custom'] as const
export type Mode = typeof modes[number]
export type Settings = {
  mode: Mode
  columns: number
  contrast: number
  inverted: boolean
  ink: string
  characters: string
}
export const defaults: Settings = {
  mode: 'Classic ASCII', columns: 170, contrast: 1, inverted: false,
  ink: '#b9f584', characters: ' .あいうえお愛',
}
export const CELL_WIDTH = 10
export const CELL_HEIGHT = 18
export const BACKGROUND = '#0c100d'
export type Grid = { columns: number; rows: number }
export type AsciiFrame = Grid & {
  glyphs: string[]
  indices: Uint16Array
  colors?: Uint8Array
  tones?: Uint8Array
}

export function gridFor(width: number, height: number, requested: number): Grid {
  const ratio = height / width * CELL_WIDTH / CELL_HEIGHT
  const columns = Math.max(1, Math.min(requested, Math.floor(400 / ratio)))
  return { columns, rows: Math.max(1, Math.min(400, Math.round(columns * ratio))) }
}

const classic = Array.from(' .,:;iloxO0X%#M@')
const braille = Array.from({ length: 256 }, (_, mask) => mask ? String.fromCodePoint(0x2800 + mask) : ' ')
const edges = [' ', '.', '-', '|', '/', '\\']
const bit = [1, 8, 2, 16, 4, 32, 64, 128]
const thresholds = [0.07, 0.57, 0.82, 0.32, 0.2, 0.7, 0.95, 0.45]

function characterSet(settings: Settings) {
  switch (settings.mode) {
    case 'Braille': return braille
    case 'Edge ASCII': return edges
    case 'Block': return Array.from(' ░▒▓█')
    case 'Binary': return ['0', '1']
    case 'Custom': {
      const chars = settings.characters.replace(/[\r\n\t]/g, '')
      if (!chars) return classic
      if (typeof Intl.Segmenter !== 'function') return Array.from(chars)
      return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(chars), part => part.segment)
    }
    default: return classic
  }
}

/** All decoders supply RGBA samples at two by four pixels per character cell. */
export function analyze(pixels: Uint8ClampedArray, grid: Grid, settings: Settings): AsciiFrame {
  const { columns, rows } = grid
  const glyphs = characterSet(settings)
  const indices = new Uint16Array(rows * columns)
  const tones = settings.mode === 'Classic ASCII' ? new Uint8Array(indices.length) : undefined
  const colors = settings.mode === 'Color ASCII' ? new Uint8Array(indices.length * 3) : undefined
  const tone = (value: number) => {
    const adjusted = Math.max(0, Math.min(1, (value - 0.5) * settings.contrast + 0.5))
    return settings.inverted ? 1 - adjusted : adjusted
  }
  const levels = settings.mode === 'Edge ASCII' ? new Float32Array(indices.length) : undefined
  for (let i = 0; i < indices.length; i++) {
    const x = i % columns
    const y = Math.floor(i / columns)
    let r = 0, g = 0, b = 0, mask = 0
    for (let n = 0; n < 8; n++) {
      const p = ((y * 4 + (n >> 1)) * columns * 2 + x * 2 + n % 2) * 4
      const alpha = pixels[p + 3] / 255
      r += pixels[p] * alpha
      g += pixels[p + 1] * alpha
      b += pixels[p + 2] * alpha
      if (settings.mode === 'Braille') {
        const luminance = (pixels[p] * 0.2126 + pixels[p + 1] * 0.7152 + pixels[p + 2] * 0.0722) * alpha / 255
        if (tone(luminance) >= thresholds[n]) mask |= bit[n]
      }
    }
    const luminance = tone((r * 0.2126 + g * 0.7152 + b * 0.0722) / 2040)
    const density = tones ? Math.pow(luminance, 0.68) : luminance
    indices[i] = settings.mode === 'Braille' ? mask : Math.round(density * (glyphs.length - 1))
    if (tones) tones[i] = Math.round(255 * Math.min(1, 0.12 + luminance * 1.15))
    if (levels) levels[i] = luminance
    if (colors) colors.set([r / 8, g / 8, b / 8], i * 3)
  }
  if (levels) {
    for (let i = 0; i < indices.length; i++) {
      const x = i % columns
      const left = levels[x ? i - 1 : i]
      const right = levels[x + 1 < columns ? i + 1 : i]
      const up = levels[i >= columns ? i - columns : i]
      const down = levels[i + columns < levels.length ? i + columns : i]
      const dx = right - left, dy = down - up
      if (Math.hypot(dx, dy) < 0.085) indices[i] = levels[i] > 0.5 ? 1 : 0
      else if (Math.abs(dx) > Math.abs(dy) * 2) indices[i] = 3
      else if (Math.abs(dy) > Math.abs(dx) * 2) indices[i] = 2
      else indices[i] = dx * dy > 0 ? 4 : 5
    }
  }
  return { ...grid, glyphs, indices, colors, tones }
}

export function linesOf(frame: AsciiFrame): string[] {
  return Array.from({ length: frame.rows }, (_, row) =>
    Array.from(frame.indices.subarray(row * frame.columns, (row + 1) * frame.columns), i => frame.glyphs[i]).join('')
  )
}
