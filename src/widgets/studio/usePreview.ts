import { useEffect, useRef, useState } from 'react'
import { processFrame, render, type AsciiFrame, type Settings } from '../../entities/ascii'
import type { Media } from '../../entities/media'

export function usePreview(media: Media | null, settings: Settings, onError: (message: string) => void) {
  const ascii = useRef<HTMLCanvasElement>(null), original = useRef<HTMLCanvasElement>(null)
  const [output, setOutput] = useState<{ frame: AsciiFrame; media: Media; settings: Settings; imageUrl?: string } | null>(null)
  const frame = output?.media === media ? output.frame : null
  const ready = !!frame && output?.settings === settings
  const [playing, setPlaying] = useState(true)
  const [time, setTime] = useState(0)
  const cursor = useRef(0)
  const controls = useRef({ settings, playing })
  controls.current = { settings, playing }

  useEffect(() => {
    let active = true, timer = 0
    let previousSettings: Settings | null = null
    let previousTime = -1, previousTick = performance.now()
    setOutput(null)
    setPlaying(true)
    setTime(0)
    cursor.current = 0
    if (!media) return
    const item = media
    const capture = item.kind === 'camera' ? document.createElement('canvas') : null
    if (capture) { capture.width = item.width; capture.height = item.height }
    async function tick() {
      const now = performance.now()
      const { settings: options, playing: play } = controls.current
      if (play && item.duration) cursor.current = (cursor.current + (now - previousTick) / 1000) % item.duration
      previousTick = now
      const t = cursor.current
      if (previousSettings !== options || t !== previousTime || item.kind === 'camera') {
        try {
          const decoded = await item.at(t)
          if (!active) return
          // A live video can advance while the worker is analyzing the frame.
          if (capture) capture.getContext('2d')!.drawImage(decoded, 0, 0, item.width, item.height)
          const source = capture ?? decoded
          const result = await processFrame(source, item.width, item.height, options)
          if (!active) return
          if (ascii.current) render(result, ascii.current, options.ink, true)
          const canvas = original.current
          const imageUrl = source instanceof HTMLImageElement ? source.src : undefined
          if (canvas && !imageUrl && (t !== previousTime || capture)) {
            if (canvas.width !== item.width || canvas.height !== item.height) {
              canvas.width = item.width
              canvas.height = item.height
            }
            const ctx = canvas.getContext('2d')!
            ctx.clearRect(0, 0, canvas.width, canvas.height)
            ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
          }
          setOutput({ frame: result, media: item, settings: options, imageUrl })
          setTime(t)
          previousSettings = options
          previousTime = t
        } catch (error) {
          if (active) onError(error instanceof Error ? error.message : String(error))
          return
        }
      }
      if (active) timer = window.setTimeout(tick, 48)
    }
    void tick()
    return () => { active = false; clearTimeout(timer) }
  }, [media, onError])

  function seek(seconds: number) {
    setPlaying(false)
    cursor.current = Math.min(seconds, Math.max(0, (media?.duration ?? 0) - 0.00001))
    setTime(cursor.current)
  }
  return { ascii, original, imageUrl: output?.media === media ? output.imageUrl : undefined, frame, ready, time, seek, playing, setPlaying }
}
