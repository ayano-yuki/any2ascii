import { processFrame } from '../../entities/ascii/processor'
import type { Settings } from '../../entities/ascii/engine'
import { render } from '../../entities/ascii/renderer'
import type { Media } from '../media/types'

export async function recordCamera(media: Media, settings: Settings, signal: AbortSignal, elapsed: (seconds: number) => void) {
  const canvas = document.createElement('canvas')
  const draw = async () => render(await processFrame(await media.at(0), media.width, media.height, settings), canvas, settings.ink)
  const mime = typeof MediaRecorder !== 'undefined' && ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(s => MediaRecorder.isTypeSupported(s))
  if (!mime || !canvas.captureStream) throw new Error('WebM camera recording is unavailable in this browser. Choose PNG to capture a frame.')
  await draw()
  const stream = canvas.captureStream(20)
  try {
    const recorder = new MediaRecorder(stream, { mimeType: mime })
    const chunks: Blob[] = []
    const stopped = new Promise<Blob>((resolve, reject) => {
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
      recorder.onstop = () => resolve(new Blob(chunks, { type: mime }))
      recorder.onerror = () => reject(new Error('The camera recording was interrupted.'))
    })
    recorder.start(1000)
    const capture = async () => {
      const start = performance.now()
      try {
        do {
          await draw()
          elapsed((performance.now() - start) / 1000)
          await new Promise(resolve => setTimeout(resolve, 50))
        } while (!signal.aborted && recorder.state === 'recording')
      } finally { if (recorder.state === 'recording') recorder.stop() }
    }
    const [blob] = await Promise.all([stopped, capture()])
    return blob
  } finally { stream.getTracks().forEach(track => track.stop()) }
}
