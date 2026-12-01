import { useEffect, useRef, useState } from 'react'
import { processFrame } from '../../entities/ascii/processor'
import type { AsciiFrame, Settings } from '../../entities/ascii/engine'
import { render } from '../../entities/ascii/renderer'
import type { Media } from '../../features/media/types'

export function usePreview(media: Media | null, settings: Settings, onError: (message: string) => void) {
  const ascii = useRef<HTMLCanvasElement>(null), original = useRef<HTMLCanvasElement>(null)
  const lastFrame = useRef<AsciiFrame | null>(null)
  const [frame, setFrame] = useState<AsciiFrame | null>(null)
  const [thumbnail, setThumbnail] = useState('')
  const [playing, setPlaying] = useState(true)
  const [time, setTime] = useState(0)
  const cursor = useRef(0)
  const controls = useRef({ settings, playing })
  controls.current = { settings, playing }

  useEffect(() => {
    let active = true, timer = 0
    let previousSettings: Settings | null = null
    let previousTime = -1, previousTick = performance.now(), makeThumbnail = true
    setFrame(null)
    lastFrame.current = null
    setThumbnail('')
    setPlaying(true)
    setTime(0)
    cursor.current = 0
    if (!media) return
    const item = media
    async function tick() {
      const now = performance.now()
      const { settings: options, playing: play } = controls.current
      if (play && item.duration) cursor.current = (cursor.current + (now - previousTick) / 1000) % item.duration
      previousTick = now
      const t = cursor.current
      if (previousSettings !== options || t !== previousTime || item.kind === 'camera') {
        try {
          const source = await item.at(t)
          if (!active) return
          const result = await processFrame(source, item.width, item.height, options)
          if (!active) return
          if (ascii.current) render(result, ascii.current, options.ink, true)
          const canvas = original.current
          if (canvas) {
            const scale = Math.min(1, 1280 / Math.max(item.width, item.height))
            const w = Math.max(1, Math.round(item.width * scale)), h = Math.max(1, Math.round(item.height * scale))
            if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
            const ctx = canvas.getContext('2d')!
            ctx.clearRect(0, 0, w, h)
            ctx.drawImage(source, 0, 0, w, h)
          }
          if (makeThumbnail) {
            const thumb = document.createElement('canvas')
            thumb.width = 88
            thumb.height = 88
            const size = Math.min(item.width, item.height)
            thumb.getContext('2d')!.drawImage(source, (item.width - size) / 2, (item.height - size) / 2, size, size, 0, 0, 88, 88)
            setThumbnail(thumb.toDataURL('image/png'))
            makeThumbnail = false
          }
          lastFrame.current = result
          setFrame(result)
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
  return { ascii, original, frame, lastFrame, thumbnail, time, seek, playing, setPlaying }
}
