import { useEffect, useRef, useState, type CSSProperties, type DragEvent } from 'react'
import { Camera, ChevronDown, ChevronLeft, ChevronRight, Columns2, Expand, FileImage, Image as ImageIcon, LoaderCircle, Minus, Minimize, Pause, Play, Plus, Type, Upload, X } from 'lucide-react'
import { CELL_HEIGHT, CELL_WIDTH } from '../../entities/ascii'
import type { Media } from '../../entities/media'
import type { usePreview } from './usePreview'

export const clock = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s) % 60).padStart(2, '0')
type View = 'compare' | 'ascii' | 'original'
const views = [{ value: 'original', label: 'Original', icon: ImageIcon }, { value: 'compare', label: 'Compare', icon: Columns2 }, { value: 'ascii', label: 'ASCII', icon: Type }] as const
const zoomStops = [0.25, 0.5, 0.75, 1, 1.5, 2, 3]

export function Preview({ media, preview, camera, busy, loading, openFile, startCamera, clear, onDrop }: {
  media: Media | null; preview: ReturnType<typeof usePreview>; camera: boolean; busy: boolean; loading: boolean
  openFile: () => void; startCamera: () => void; clear: () => void; onDrop: (file: File) => void
}) {
  const [view, setView] = useState<View>('compare')
  const [split, setSplit] = useState(40)
  const [zoom, setZoom] = useState<number | 'fit'>('fit')
  const [bounds, setBounds] = useState({ width: 1, height: 1 })
  const [dragging, setDragging] = useState(false), [expanded, setExpanded] = useState(false)
  const panel = useRef<HTMLElement>(null), viewport = useRef<HTMLDivElement>(null)
  const frame = preview.frame, show = !!(media && frame), compare = show && view === 'compare'
  const duration = media?.duration ?? 0
  const width = view === 'original' ? media?.width ?? 1 : (frame?.columns ?? 1) * CELL_WIDTH
  const height = view === 'original' ? media?.height ?? 1 : (frame?.rows ?? 1) * CELL_HEIGHT
  const padding = bounds.width < 580 ? 20 : 48
  const fit = Math.max(0.001, Math.min((bounds.width - padding) / width, (bounds.height - padding) / height))
  const scale = zoom === 'fit' ? fit : zoom

  useEffect(() => {
    const element = viewport.current!
    const observer = new ResizeObserver(() => setBounds({ width: element.clientWidth, height: element.clientHeight }))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  useEffect(() => { setZoom('fit') }, [media])
  useEffect(() => {
    const full = () => setExpanded(!!document.fullscreenElement)
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setExpanded(false) }
    document.addEventListener('fullscreenchange', full)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('fullscreenchange', full); document.removeEventListener('keydown', key) }
  }, [])
  async function expand() {
    if (document.fullscreenElement) { await document.exitFullscreen(); return }
    if (expanded) { setExpanded(false); return }
    try {
      if (panel.current?.requestFullscreen) await panel.current.requestFullscreen()
      else setExpanded(true)
    } catch { setExpanded(true) }
  }
  function drop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    if (!busy && e.dataTransfer.files[0]) onDrop(e.dataTransfer.files[0])
  }
  return <section ref={panel} className={'preview-workspace' + (expanded ? ' expanded' : '')} aria-label="Media preview"
    onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDragging(!busy) } }}
    onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false) }} onDrop={drop}>
    <div className="document-bar">
      <div className="document-tab">
        {camera ? <Camera size={15} /> : <FileImage size={15} />}
        <h1 title={media?.name}>{media?.name ?? (camera ? 'Webcam' : 'No file open')}</h1>
        {media && <button className="icon-button" disabled={busy} title={camera ? 'Stop camera' : 'Close file'} aria-label={camera ? 'Stop camera' : 'Close file'} onClick={clear}><X size={13} /></button>}
      </div>
      <div className="view-switch" role="group" aria-label="Preview view">{views.map(item =>
        <button key={item.value} aria-pressed={view === item.value} onClick={() => setView(item.value)}><item.icon size={14} />{item.label}</button>
      )}</div>
    </div>
    <div className="viewport-container">
      <div className="viewport" ref={viewport}>
        <div className="mat" style={{ minWidth: show && zoom !== 'fit' ? Math.ceil(width * scale) + padding : 0, minHeight: show && zoom !== 'fit' ? Math.ceil(height * scale) + padding : 0 }}>
          <div className="artboard" hidden={!show} style={{ width: width * scale, height: height * scale, '--split': split + '%' } as CSSProperties}>
            <canvas ref={preview.ascii} hidden={view === 'original'} aria-label="ASCII artwork" />
            <div className={'original-layer' + (compare ? ' clipped' : '')} hidden={view === 'ascii'} aria-label="Original media" role="img">
              {preview.imageUrl && <img src={preview.imageUrl} alt="" draggable={false} />}
              <canvas ref={preview.original} hidden={!!preview.imageUrl} />
            </div>
            {compare && <>
              <span className="split-line" aria-hidden="true"><span><ChevronLeft size={12} /><ChevronRight size={12} /></span></span>
              <input type="range" className="comparison-range" aria-label="Comparison divider" aria-valuetext={split + '% original'} min={0} max={100} value={split} onChange={e => setSplit(+e.target.value)} />
              <div className="image-labels"><span>Original</span><span>ASCII</span></div>
            </>}
          </div>
        </div>
      </div>
      {!show && <div className="empty-state">{loading || media ? <LoaderCircle className="spin" /> : camera ? <Camera /> : <FileImage />}
        <strong>{loading || media ? 'Preparing preview…' : camera ? 'Camera is off' : 'Drop a file to begin'}</strong>
        {!loading && !media && <button onClick={camera ? startCamera : openFile}>{camera ? 'Start camera' : 'Choose file…'}</button>}
      </div>}
      {dragging && <div className="drag-overlay"><Upload size={22} />Drop to open</div>}
    </div>
    <div className="canvas-toolbar">
      {duration > 0 ? <div className="transport"><button className="icon-button" disabled={busy} aria-label={preview.playing ? 'Pause' : 'Play'} onClick={() => preview.setPlaying(!preview.playing)}>{preview.playing ? <Pause size={15} /> : <Play size={15} />}</button>
        <span>{clock(preview.time)} / {clock(duration)}</span><input type="range" aria-label="Playback position" disabled={busy} min={0} max={duration} step={0.01} value={preview.time} style={{ '--fill': preview.time / duration * 100 + '%' } as CSSProperties} onChange={e => preview.seek(+e.target.value)} /></div> :
        <span className="source-size">{media ? media.width + ' × ' + media.height + ' px' : 'No source'}</span>}
      <div className="zoom-tools"><button className="icon-button" aria-label="Zoom out" disabled={!show || scale <= zoomStops[0]} onClick={() => setZoom(zoomStops.filter(z => z < scale).at(-1) ?? zoomStops[0])}><Minus size={14} /></button>
        <span className="zoom-select"><select aria-label="Canvas zoom" disabled={!show} value={zoom} onChange={e => setZoom(e.target.value === 'fit' ? 'fit' : Number(e.target.value))}><option value="fit">Fit</option>{zoomStops.map(z => <option key={z} value={z}>{z * 100}%</option>)}</select><ChevronDown size={11} /></span>
        <button className="icon-button" aria-label="Zoom in" disabled={!show || scale >= zoomStops[zoomStops.length - 1]} onClick={() => setZoom(zoomStops.find(z => z > scale) ?? zoomStops[zoomStops.length - 1])}><Plus size={14} /></button>
        <button className="icon-button fullscreen-button" aria-label={expanded ? 'Exit fullscreen' : 'Fullscreen'} title="Fullscreen" onClick={expand}>{expanded ? <Minimize size={15} /> : <Expand size={15} />}</button>
      </div>
    </div>
  </section>
}
