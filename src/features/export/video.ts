import { Output, BufferTarget, Mp4OutputFormat, WebMOutputFormat, CanvasSource, getFirstEncodableVideoCodec } from 'mediabunny'

export function videoEncoder(canvas: HTMLCanvasElement, extension: 'MP4' | 'WebM') {
  const format = extension === 'MP4' ? new Mp4OutputFormat() : new WebMOutputFormat()
  const target = new BufferTarget()
  const output = new Output({ format, target })
  let source: CanvasSource
  return {
    async add(_ctx: CanvasRenderingContext2D, time: number, duration: number) {
      if (!source) {
        const bitrate = 4_000_000
        const codec = await getFirstEncodableVideoCodec(format.getSupportedVideoCodecs(), { width: canvas.width, height: canvas.height, bitrate })
        if (!codec) throw new Error(`This browser has no available ${extension} encoder. Try another output format.`)
        source = new CanvasSource(canvas, { codec, bitrate })
        output.addVideoTrack(source)
        await output.start()
      }
      await source.add(time, duration)
    },
    async finish() {
      source.close()
      await output.finalize()
      return new Blob([target.buffer!], { type: format.mimeType })
    },
    async cancel() { if (output.state === 'started') await output.cancel() },
  }
}
