import { analyze, type Grid, type Settings } from './engine'

export type Job = { id: number; bitmap: ImageBitmap; grid: Grid; settings: Settings }
let surface: OffscreenCanvas
self.onmessage = ({ data }: MessageEvent<Job>) => {
  const { id, bitmap, grid, settings } = data
  try {
    const w = grid.columns * 2, h = grid.rows * 4
    surface ??= new OffscreenCanvas(w, h)
    if (surface.width !== w || surface.height !== h) { surface.width = w; surface.height = h }
    const ctx = surface.getContext('2d', { willReadFrequently: true })!
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(bitmap, 0, 0, w, h)
    const frame = analyze(ctx.getImageData(0, 0, w, h).data, grid, settings)
    const transfer = [frame.indices.buffer]
    if (frame.tones) transfer.push(frame.tones.buffer)
    if (frame.colors) transfer.push(frame.colors.buffer)
    self.postMessage({ id, frame }, { transfer })
  } catch (error) {
    self.postMessage({ id, error: String(error) })
  } finally { bitmap.close() }
}
