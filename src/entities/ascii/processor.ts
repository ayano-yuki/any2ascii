import { analyze, gridFor, type AsciiFrame, type Settings } from './engine'
import type { Job } from './worker'
import type { FrameSource } from '../../shared/lib/frame'

const pending = new Map<number, { resolve: (value: AsciiFrame) => void; reject: (error: Error) => void }>()
let worker: Worker | undefined
let unavailable = false
let sequence = 0
let sample: HTMLCanvasElement

function getWorker() {
  if (unavailable || typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') return
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => {
      const job = pending.get(data.id)
      pending.delete(data.id)
      if (data.error) job?.reject(new Error(data.error))
      else job?.resolve(data.frame)
    }
    worker.onerror = () => {
      unavailable = true
      for (const job of pending.values()) job.reject(new Error('Worker unavailable'))
      pending.clear()
      worker?.terminate()
      worker = undefined
    }
  }
  return worker
}

export async function processFrame(source: FrameSource, width: number, height: number, settings: Settings): Promise<AsciiFrame> {
  const grid = gridFor(width, height, settings.columns)
  try {
    const activeWorker = getWorker()
    if (activeWorker) {
      const bitmap = await createImageBitmap(source)
      if (activeWorker !== worker) {
        bitmap.close()
        throw new Error('Worker unavailable')
      }
      const id = ++sequence
      return await new Promise<AsciiFrame>((resolve, reject) => {
        pending.set(id, { resolve, reject })
        try {
          activeWorker.postMessage({ id, bitmap, grid, settings } satisfies Job, [bitmap])
        } catch (error) {
          pending.delete(id)
          bitmap.close()
          reject(error)
        }
      })
    }
  } catch { /* SVGs and partial OffscreenCanvas implementations use the same CPU engine. */ }
  sample ??= document.createElement('canvas')
  sample.width = grid.columns * 2
  sample.height = grid.rows * 4
  const ctx = sample.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(source, 0, 0, sample.width, sample.height)
  return analyze(ctx.getImageData(0, 0, sample.width, sample.height).data, grid, settings)
}
