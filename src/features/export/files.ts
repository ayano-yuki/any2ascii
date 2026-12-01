import { linesOf, type AsciiFrame, type Settings } from '../../entities/ascii/engine'
import { render, renderSvg } from '../../entities/ascii/renderer'
import { processFrame } from '../../entities/ascii/processor'
import type { Kind, Media } from '../media/types'

export const formats = {
  image: ['PNG', 'SVG', 'TXT'], gif: ['GIF', 'WebM'],
  video: ['MP4', 'WebM', 'GIF'], camera: ['PNG', 'WebM'],
} as const satisfies Record<Kind, readonly string[]>
export type Format = (typeof formats)[Kind][number]

export function download(blob: Blob, name: string, format: Format) {
  const anchor = document.createElement('a')
  const url = URL.createObjectURL(blob)
  anchor.href = url
  anchor.download = name.replace(/\.[^.]+$/, '') + '-ascii.' + format.toLowerCase()
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export async function still(frame: AsciiFrame, ink: string, format: 'PNG' | 'SVG' | 'TXT') {
  if (format === 'TXT') return new Blob([linesOf(frame).join('\n')], { type: 'text/plain;charset=utf-8' })
  if (format === 'SVG') return new Blob([renderSvg(frame, ink)], { type: 'image/svg+xml' })
  const canvas = document.createElement('canvas')
  render(frame, canvas, ink)
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed.')), 'image/png'))
}

export async function animation(media: Media, settings: Settings, format: 'GIF' | 'MP4' | 'WebM', signal: AbortSignal, progress: (value: number) => void) {
  if (!media.frames) throw new Error('Select an animated file first.')
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const encoder = format === 'GIF' ? await import('./gif').then(m => m.gifEncoder()) :
    await import('./video').then(m => m.videoEncoder(canvas, format))
  try {
    let count = 0
    for await (const sample of media.frames()) {
      signal.throwIfAborted()
      const frame = await processFrame(sample.source, media.width, media.height, settings)
      render(frame, canvas, settings.ink)
      await encoder.add(ctx, sample.time, sample.duration)
      progress(Math.min(1, (sample.time + sample.duration) / media.duration))
      count++
      if (format === 'GIF') await new Promise(resolve => setTimeout(resolve, 0))
    }
    signal.throwIfAborted()
    if (!count) throw new Error('The file contains no readable frames.')
    return await encoder.finish()
  } catch (error) { await encoder.cancel(); throw error }
}
