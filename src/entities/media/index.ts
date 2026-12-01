import type { FrameSource } from '../../shared/lib/frame'

export type Kind = 'image' | 'gif' | 'video' | 'camera'
export type Sample = { source: FrameSource; time: number; duration: number }
export type Media = {
  kind: Kind
  name: string
  width: number
  height: number
  duration: number
  at: (seconds: number) => FrameSource | Promise<FrameSource>
  frames?: () => AsyncGenerator<Sample>
  dispose: () => void
}
