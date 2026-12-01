import type { Media } from '../../entities/media'

async function readImage(url: string, name: string, release: () => void): Promise<Media> {
  const image = new Image()
  image.src = url
  try { await image.decode() }
  catch { release(); throw new Error('This image could not be read. Try a PNG, JPEG, WebP, or SVG file.') }
  return { name, kind: 'image', width: image.naturalWidth, height: image.naturalHeight, duration: 0, at: () => image, dispose: release }
}

export const sampleName = 'marble-bust.webp'
export const loadDemo = () => readImage(import.meta.env.BASE_URL + 'samples/' + sampleName, sampleName, () => {})

export async function openFile(file: File): Promise<Media> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (file.type === 'image/gif' || ext === 'gif') return (await import('./gif')).readGif(file)
  if (/^(mp4|webm|mov)$/.test(ext) || /^video\/(mp4|webm|quicktime)$/.test(file.type)) {
    return (await import('./video')).readVideo(file)
  }
  if (/^(png|jpe?g|webp|svg)$/.test(ext) || /^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) {
    const url = URL.createObjectURL(file)
    return readImage(url, file.name, () => URL.revokeObjectURL(url))
  }
  throw new Error('Choose a PNG, JPEG, WebP, SVG, GIF, MP4, WebM, or MOV file.')
}

export async function openCamera(): Promise<Media> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access requires HTTPS or localhost and a browser with webcam support.')
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user' } })
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.srcObject = stream
  const dispose = () => { stream.getTracks().forEach(track => track.stop()); video.srcObject = null }
  try { await video.play() } catch (error) { dispose(); throw error }
  return { name: 'Webcam', kind: 'camera', width: video.videoWidth, height: video.videoHeight, duration: 0, at: () => video, dispose }
}
