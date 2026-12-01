import { GIFEncoder, applyPalette, quantize } from 'gifenc'

export function gifEncoder() {
  const encoder = GIFEncoder()
  let writtenMs = 0
  return {
    async add(ctx: CanvasRenderingContext2D, time: number, duration: number) {
      const { width, height } = ctx.canvas
      const rgba = ctx.getImageData(0, 0, width, height).data
      const palette = quantize(rgba, 256)
      const endMs = Math.round((time + duration) * 100) * 10
      const delay = Math.max(10, endMs - writtenMs)
      writtenMs += delay
      encoder.writeFrame(applyPalette(rgba, palette), width, height, { palette, delay, repeat: 0 })
    },
    async finish() { encoder.finish(); return new Blob([encoder.bytes()], { type: 'image/gif' }) },
    async cancel() {},
  }
}
