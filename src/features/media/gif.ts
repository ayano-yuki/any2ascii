import { decompressFrame, parseGIF, type ParsedFrame } from 'gifuct-js'
import type { Media } from '../../entities/media'

export async function readGif(file: File): Promise<Media> {
  const gif = parseGIF(await file.arrayBuffer())
  const frames = gif.frames.filter(frame => 'image' in frame)
  if (!frames.length) throw new Error('This GIF contains no image frames.')
  const { width, height, backgroundColorIndex } = gif.lsd
  let duration = 0
  const timing = frames.map(frame => {
    const time = duration
    const delay = (frame.gce?.delay || 10) / 100
    duration += delay
    return { time, duration: delay }
  })
  function compositor() {
    const surface = document.createElement('canvas'), patch = document.createElement('canvas')
    surface.width = width
    surface.height = height
    const ctx = surface.getContext('2d', { willReadFrequently: true })!
    const tile = patch.getContext('2d')!
    let current = -1, previous: ParsedFrame | undefined, saved: ImageData | undefined
    function clear(left: number, top: number, w: number, h: number, transparent: boolean) {
      const bg = gif.gct?.[backgroundColorIndex]
      if (bg && !transparent) {
        ctx.fillStyle = `rgb(${bg.join(',')})`
        ctx.fillRect(left, top, w, h)
      } else ctx.clearRect(left, top, w, h)
    }
    return (index: number) => {
      if (index < current || current < 0) {
        clear(0, 0, width, height, !!frames[0].gce?.extras.transparentColorGiven)
        current = -1
        previous = undefined
        saved = undefined
      }
      while (current < index) {
        if (previous) {
          const { left, top, width: w, height: h } = previous.dims
          if (previous.disposalType === 2) clear(left, top, w, h, previous.transparentIndex !== undefined)
          if (previous.disposalType === 3 && saved) ctx.putImageData(saved, left, top)
        }
        const frame = decompressFrame(frames[++current], gif.gct, true)
        const { left, top, width: w, height: h } = frame.dims
        saved = frame.disposalType === 3 ? ctx.getImageData(left, top, w, h) : undefined
        patch.width = w
        patch.height = h
        const data = tile.createImageData(w, h)
        data.data.set(frame.patch)
        tile.putImageData(data, 0, 0)
        ctx.drawImage(patch, left, top)
        previous = frame
      }
      return surface
    }
  }
  const draw = compositor()
  return {
    kind: 'gif', name: file.name, width, height, duration,
    at(seconds) {
      let lo = 0, hi = timing.length
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1
        if (timing[mid].time <= seconds) lo = mid
        else hi = mid
      }
      return draw(lo)
    },
    async *frames() {
      const exportFrame = compositor()
      for (let i = 0; i < frames.length; i++) yield { source: exportFrame(i), ...timing[i] }
    },
    dispose() {},
  }
}
