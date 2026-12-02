import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Camera, Check, ChevronDown, CircleHelp, Copy, Download, FolderOpen, ShieldCheck, Square, Terminal, X } from 'lucide-react'
import { CELL_WIDTH, CELL_HEIGHT, defaults, linesOf, type Settings } from '../../entities/ascii'
import { animation, download, formats, recordCamera, still, type Format } from '../../features/export'
import { SettingsPanel } from './Controls'
import { SampleMenu } from './SampleMenu'
import { Preview, clock } from './Preview'
import { Guide } from './Guide'
import { useMedia } from './useMedia'
import { usePreview } from './usePreview'

export function Studio() {
  const [settings, setSettings] = useState<Settings>({ ...defaults })
  const input = useMedia(), media = input.media
  const preview = usePreview(media, settings, input.setError)
  const [guide, setGuide] = useState(false)
  const [notice, setNotice] = useState('')
  const [format, setFormat] = useState<Format>('PNG')
  const [job, setJob] = useState<'save' | 'record' | null>(null)
  const [progress, setProgress] = useState(0)
  const abort = useRef<AbortController | null>(null), mounted = useRef(true)
  const picker = useRef<HTMLInputElement>(null)
  const allowed: readonly Format[] = formats[media?.kind ?? 'image']
  const selectedFormat = allowed.includes(format) ? format : allowed[0]

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; abort.current?.abort() }
  }, [])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 3000)
    return () => clearTimeout(timer)
  }, [notice])
  async function copyText() {
    if (!preview.frame) return
    try {
      const text = linesOf(preview.frame).join('\n')
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text)
      else {
        const area = document.createElement('textarea')
        area.value = text
        document.body.append(area)
        area.select()
        const copied = document.execCommand('copy')
        area.remove()
        if (!copied) throw new Error('Clipboard unavailable')
      }
      setNotice('ASCII text copied')
    } catch { input.setError('Clipboard access is unavailable in this browser.') }
  }
  async function save() {
    const frame = preview.frame
    if (!media || !frame || !preview.ready || abort.current) return
    const control = new AbortController()
    abort.current = control
    const isRecording = media.kind === 'camera' && selectedFormat === 'WebM'
    const resume = preview.playing
    setJob(isRecording ? 'record' : 'save')
    setProgress(0)
    input.setError('')
    if (media.duration) preview.setPlaying(false)
    try {
      let blob: Blob
      if (selectedFormat === 'PNG' || selectedFormat === 'SVG' || selectedFormat === 'TXT') {
        blob = await still(frame, settings.ink, selectedFormat)
      } else if (isRecording) {
        blob = await recordCamera(media, settings, control.signal, setProgress)
      } else {
        blob = await animation(media, settings, selectedFormat, control.signal, setProgress)
      }
      if (mounted.current && (!control.signal.aborted || isRecording)) {
        download(blob, media.name, selectedFormat)
        setNotice('Export downloaded')
      }
    } catch (e) {
      if (!control.signal.aborted && mounted.current) input.setError(e instanceof Error ? e.message : String(e))
    } finally {
      abort.current = null
      if (mounted.current) { setJob(null); preview.setPlaying(resume) }
    }
  }
  const locked = !!job
  const camera = input.tab === 'camera'
  const recording = camera && selectedFormat === 'WebM'
  const ready = preview.ready && !input.loading
  const openFile = () => picker.current?.click()
  function toggleCamera() {
    if (camera) { input.changeTab('file'); return }
    input.changeTab('camera')
    void input.startCamera()
  }
  const frame = preview.frame
  return <div className="editor">
    <header className="app-toolbar">
      <div className="brand"><span className="brand-icon"><Terminal size={19} strokeWidth={2.8} /></span>any2ascii</div>
      <div className="file-tools" aria-label="Input controls">
        <button className="tool-button" disabled={locked} onClick={openFile}><FolderOpen size={16} />Open file…</button>
        <button className="tool-button" disabled={locked} aria-pressed={camera} onClick={toggleCamera}><Camera size={16} />{camera ? 'Close webcam' : 'Webcam'}</button>
        <SampleMenu current={input.sample} choose={input.demo} disabled={locked} />
      </div>
      <button className="tool-button guide-button" title="Format guide" aria-label="Format guide" onClick={() => setGuide(true)}><CircleHelp size={17} /><span>Format guide</span></button>
      <input className="sr-only" type="file" ref={picker} tabIndex={-1} disabled={locked} aria-label="Upload media" accept=".png,.jpg,.jpeg,.webp,.svg,.gif,.mp4,.webm,.mov" onChange={e => { if (e.target.files?.[0]) void input.upload(e.target.files[0]); e.target.value = '' }} />
    </header>
    {input.error && <div role="alert" className="error-banner"><AlertCircle size={16} /><span>{input.error}</span><button className="icon-button" aria-label="Dismiss error" onClick={() => input.setError('')}><X size={15} /></button></div>}
    <main className="work-area">
      <Preview media={media} preview={preview} camera={camera} busy={locked} loading={input.loading} openFile={openFile} startCamera={input.startCamera} clear={input.clear} onDrop={input.upload} />
      <aside className="inspector" aria-label="Output inspector">
        <SettingsPanel settings={settings} change={delta => setSettings(s => ({ ...s, ...delta }))} reset={() => { setSettings({ ...defaults }); setNotice('Settings reset') }} locked={locked} />
        <section className="export-section">
          <h2>Export</h2>
          <label className="select-field"><span>Format</span><span className="select-shell"><select aria-label="Export format" disabled={locked || !frame} value={selectedFormat} onChange={e => setFormat(e.target.value as Format)}>{allowed.map(f => <option key={f}>{f}</option>)}</select><ChevronDown size={14} /></span></label>
          <dl className="output-info"><div><dt>Grid</dt><dd>{frame ? frame.columns + ' × ' + frame.rows + ' chars' : '—'}</dd></div>
            {selectedFormat !== 'TXT' && <div><dt>Output size</dt><dd>{frame ? frame.columns * CELL_WIDTH + ' × ' + frame.rows * CELL_HEIGHT + ' px' : '—'}</dd></div>}
          </dl>
          {job ? <button className="save-button" onClick={() => abort.current?.abort()}><Square size={14} />{job === 'record' ? 'Stop and save · ' + clock(progress) : 'Cancel export · ' + Math.round(progress * 100) + '%'}</button> :
            <button className="save-button" disabled={!ready} onClick={save}>{recording ? <Camera size={16} /> : <Download size={16} />}{recording ? 'Record WebM' : 'Export ' + selectedFormat}</button>}
          <button className="copy-button" disabled={!ready} onClick={copyText}><Copy size={14} />Copy text</button>
        </section>
      </aside>
    </main>
    <footer className="status-bar"><span role="status"><span className={'ready-dot' + (!ready ? ' idle' : '')} />{job === 'record' ? 'Recording' : job ? 'Exporting' : input.loading ? 'Opening file…' : !media ? 'Waiting for input' : ready ? 'Ready' : 'Rendering…'}</span><span><ShieldCheck size={13} />Processed locally</span></footer>
    {guide && <Guide close={() => setGuide(false)} />}
    {notice && <div role="status" className="toast"><Check size={14} />{notice}</div>}
  </div>
}
