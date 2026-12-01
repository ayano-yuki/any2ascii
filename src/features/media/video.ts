import { Input, ALL_FORMATS, BlobSource, CanvasSink } from 'mediabunny'
import type { Media } from '../../entities/media'

function ready(video: HTMLVideoElement) {
  return new Promise<void>((resolve, reject) => {
    const clean = () => { video.onloadeddata = null; video.onerror = null }
    video.onloadeddata = () => { clean(); resolve() }
    video.onerror = () => { clean(); reject(new Error('This browser cannot decode the video codec in this file.')) }
  })
}

async function nativeVideo(file: File): Promise<Media> {
  const url = URL.createObjectURL(file)
  async function open() {
    const video = document.createElement('video')
    video.preload = 'auto'
    video.playsInline = true
    video.muted = true
    const loaded = ready(video)
    video.src = url
    await loaded
    return video
  }
  async function seek(video: HTMLVideoElement, time: number) {
    if (Math.abs(time - video.currentTime) < 0.001 && !video.seeking) return video
    await new Promise<void>((resolve, reject) => {
      const clear = () => { video.onseeked = null; video.onerror = null }
      video.onseeked = () => { clear(); resolve() }
      video.onerror = () => { clear(); reject(new Error('Could not read this video frame.')) }
      video.currentTime = time
    })
    return video
  }
  const release = (video: HTMLVideoElement) => { video.removeAttribute('src'); video.load() }
  try {
    const video = await open()
    const duration = video.duration
    if (!Number.isFinite(duration) || duration <= 0) throw new Error('The video has no readable duration.')
    return {
      kind: 'video', name: file.name, duration, width: video.videoWidth, height: video.videoHeight,
      at: t => seek(video, t),
      async *frames() {
        const decoder = await open()
        try {
          for (let i = 0; i < Math.ceil(duration * 24); i++) {
            const time = i / 24
            yield { source: await seek(decoder, time), time, duration: Math.min(1 / 24, duration - time) }
          }
        } finally { release(decoder) }
      },
      dispose() { release(video); URL.revokeObjectURL(url) },
    }
  } catch (error) { URL.revokeObjectURL(url); throw error }
}

export async function readVideo(file: File): Promise<Media> {
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) })
  try {
    const track = await input.getPrimaryVideoTrack()
    if (!track || !await track.canDecode()) throw new Error('Native decoding required')
    const [width, height, start, end] = await Promise.all([
      track.getDisplayWidth(), track.getDisplayHeight(), track.getFirstTimestamp(), track.computeDuration(),
    ])
    const duration = end - start
    if (!(duration > 0)) throw new Error('Missing video duration')
    const sink = new CanvasSink(track, { poolSize: 2 })
    return {
      kind: 'video', name: file.name, width, height, duration,
      async at(seconds) {
        const frame = await sink.getCanvas(start + Math.max(0, Math.min(seconds, duration - 0.000001)))
        if (!frame) throw new Error('This video frame could not be decoded.')
        return frame.canvas
      },
      async *frames() {
        for await (const frame of new CanvasSink(track, { poolSize: 2 }).canvases()) {
          yield { source: frame.canvas, time: Math.max(0, frame.timestamp - start), duration: frame.duration }
        }
      },
      dispose: () => input.dispose(),
    }
  } catch {
    input.dispose()
    return nativeVideo(file)
  }
}
