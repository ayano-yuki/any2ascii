import test from 'node:test'
import assert from 'node:assert/strict'
import { analyze, defaults, gridFor, linesOf, modes } from '../src/entities/ascii/engine.ts'

const grid = { columns: 2, rows: 1 }
const pixels = new Uint8ClampedArray(4 * 4 * 4)
for (let i = 0; i < pixels.length; i += 4) {
  const white = i / 4 % 4 >= 2
  pixels.set([white ? 255 : 0, white ? 255 : 0, white ? 255 : 0, 255], i)
}

test('black and white occupy opposite ends of each palette', () => {
  for (const mode of modes) {
    const frame = analyze(pixels, grid, { ...defaults, mode })
    assert.equal(frame.indices.length, 2)
    assert.equal(linesOf(frame).length, 1)
    if (mode !== 'Edge ASCII') assert.notEqual(frame.indices[0], frame.indices[1], mode)
  }
  assert.deepEqual(linesOf(analyze(pixels, grid, defaults)), [' @'])
  assert.deepEqual(linesOf(analyze(pixels, grid, { ...defaults, inverted: true })), ['@ '])
})
test('Braille maps sampled pixels to the Unicode dot positions', () => {
  const dots = new Uint8ClampedArray(32)
  dots.fill(255, 28)
  assert.deepEqual(linesOf(analyze(dots, { columns: 1, rows: 1 }, { ...defaults, mode: 'Braille' })), ['⢀'])
})
test('Japanese and composed custom characters survive text export', () => {
  assert.deepEqual(linesOf(analyze(pixels, grid, { ...defaults, mode: 'Custom', characters: '月👩‍🎨' })), ['月👩‍🎨'])
})
test('color mode retains RGB values and transparent samples composite to black', () => {
  const red = new Uint8ClampedArray(32)
  for (let p = 0; p < 32; p += 4) red.set([255, 0, 0, 255], p)
  const frame = analyze(red, { columns: 1, rows: 1 }, { ...defaults, mode: 'Color ASCII' })
  assert.deepEqual(Array.from(frame.colors!), [255, 0, 0])
  for (let p = 3; p < 32; p += 4) red[p] = 0
  assert.equal(linesOf(analyze(red, { columns: 1, rows: 1 }, defaults))[0], ' ')
})
test('cell geometry accounts for aspect ratio and extreme source dimensions', () => {
  assert.deepEqual(gridFor(1500, 900, 150), { columns: 150, rows: 50 })
  assert.deepEqual(gridFor(1, 30000, 150), { columns: 1, rows: 400 })
})
test('saturated blue gets a visible glyph and retains its hue', () => {
  const blue = new Uint8ClampedArray(32)
  for (let p = 0; p < blue.length; p += 4) blue.set([5, 15, 240, 255], p)
  const one = { columns: 1, rows: 1 }
  const original = analyze(blue, one, defaults)
  assert.ok(original.indices[0] > original.glyphs.length / 2)
  assert.deepEqual([...original.colors!], [5, 15, 240])
  const gray = analyze(blue, one, { ...defaults, saturation: 0 })
  assert.equal(new Set(gray.colors).size, 1)
  assert.deepEqual(gray.indices, original.indices)
  const boosted = analyze(blue, one, { ...defaults, saturation: 2 })
  assert.deepEqual([...boosted.colors!], [0, 1, 255])
})
test('source color can be switched independently of the Braille glyphs', () => {
  const one = { columns: 1, rows: 1 }
  const orange = new Uint8ClampedArray(32)
  for (let p = 0; p < orange.length; p += 4) orange.set([250, 134, 20, 255], p)
  for (const mode of ['Braille', 'Block', 'Edge ASCII', 'Binary', 'Custom'] as const) {
    const full = analyze(orange, one, { ...defaults, mode, sourceColors: true })
    const ink = analyze(orange, one, { ...defaults, mode, sourceColors: false })
    assert.deepEqual([...full.colors!], [250, 134, 20])
    assert.equal(ink.colors, undefined)
    assert.deepEqual(ink.indices, full.indices)
  }
})
