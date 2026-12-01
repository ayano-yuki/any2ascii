import { useEffect, useRef, useState } from 'react'
import { AlertCircle, BookOpen, Camera, Check, ChevronDown, Copy, Download, Expand, FileDown, FileImage, Grid2X2, Languages, LoaderCircle, Minimize, Pause, Play, Scan, ShieldCheck, Square, Terminal, X } from 'lucide-react'
import { defaults, linesOf, type Settings } from '../../entities/ascii/engine'
import { animation, download, formats, still, type Format } from '../../features/export/files'
import { recordCamera } from '../../features/export/camera'
import { SourcePanel, SettingsPanel, type Translate } from './Controls'
import { Guide } from './Guide'
import { useMedia } from './useMedia'
import { usePreview } from './usePreview'

function clock(seconds: number) { return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds) % 60).padStart(2, '0') }

export function Studio() {
  const [japanese, setJapanese] = useState(() => {
    try { const lang = localStorage.getItem('any2ascii-language'); if (lang) return lang === 'ja' } catch { /* optional preference */ }
    return navigator.language.startsWith('ja')
  })
  const t: Translate = (en, ja) => japanese ? ja : en
  const [settings, setSettings] = useState<Settings>({ ...defaults })
  const input = useMedia(), media = input.media
  const preview = usePreview(media, settings, input.setError)
  const [view, setView] = useState<'ascii' | 'original'>('ascii')
  const [guide, setGuide] = useState(false), [expanded, setExpanded] = useState(false)
  const [notice, setNotice] = useState('')
  const [format, setFormat] = useState<Format>('PNG')
  const [job, setJob] = useState<'save' | 'record' | null>(null)
  const [progress, setProgress] = useState(0)
  const abort = useRef<AbortController | null>(null), mounted = useRef(true)
  const previewPanel = useRef<HTMLElement>(null)
  const allowed: readonly Format[] = formats[media?.kind ?? 'image']
  const selectedFormat = allowed.includes(format) ? format : allowed[0]

  useEffect(() => {
    document.documentElement.lang = japanese ? 'ja' : 'en'
    try { localStorage.setItem('any2ascii-language', japanese ? 'ja' : 'en') } catch { /* optional */ }
  }, [japanese])
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; abort.current?.abort() }
  }, [])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 3000)
    return () => clearTimeout(timer)
  }, [notice])
  useEffect(() => {
    const onFull = () => setExpanded(!!document.fullscreenElement)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setExpanded(false) }
    document.addEventListener('fullscreenchange', onFull)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('fullscreenchange', onFull); document.removeEventListener('keydown', onKey) }
  }, [])

  async function expand() {
    if (document.fullscreenElement) { await document.exitFullscreen(); return }
    if (expanded) { setExpanded(false); return }
    try {
      if (previewPanel.current?.requestFullscreen) await previewPanel.current.requestFullscreen()
      else setExpanded(true)
    } catch { setExpanded(true) }
  }
  async function copyText() {
    if (!preview.lastFrame.current) return
    try {
      const text = linesOf(preview.lastFrame.current).join('\n')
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
      setNotice(t('ASCII text copied', 'ASCIIテキストをコピーしました'))
    } catch { input.setError(t('Clipboard access is unavailable in this browser.', 'このブラウザではクリップボードに書き込めません。')) }
  }
  async function save() {
    const frame = preview.lastFrame.current
    if (!media || !frame || abort.current) return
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
        setNotice(t('Export downloaded', '書き出しが完了しました'))
      }
    } catch (e) {
      if (!control.signal.aborted && mounted.current) input.setError(e instanceof Error ? e.message : String(e))
    } finally {
      abort.current = null
      if (mounted.current) { setJob(null); preview.setPlaying(resume) }
    }
  }
  const ramp = preview.frame?.glyphs ?? Array.from(' .:-=+*#%@')
  const shownRamp = Array.from({ length: Math.min(10, ramp.length) }, (_, i) => ramp[Math.round(i * (ramp.length - 1) / (Math.min(10, ramp.length) - 1 || 1))])
  const showCanvas = !!(media && preview.frame)
  return <div className="app-shell">
    <header className="site-header"><div className="header-inner">
      <div className="brand"><span className="brand-icon"><Terminal strokeWidth={2.8} /></span><span>any2ascii</span></div>
      <nav aria-label={t('Main navigation', 'メインナビゲーション')} className="main-nav">
        <button className="nav-item active" aria-current="page" onClick={() => { setGuide(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }}><Grid2X2 size={15} />{t('Studio', 'スタジオ')}</button>
        <button className="nav-item" onClick={() => setGuide(true)}><BookOpen size={15} />{t('Format guide', '対応形式')}</button>
      </nav>
      <div className="header-right"><span className="local-status"><span className="status-dot" />{t('Local processing', 'ローカル処理')}</span><span className="header-divider" /><button className="language" onClick={() => setJapanese(!japanese)} aria-label={t('日本語に切り替える', 'Switch to English')} title={t('日本語に切り替える', 'Switch to English')}><Languages size={16} />{japanese ? 'JA' : 'EN'}</button></div>
    </div></header>
    <main className="workspace">
      <div className="intro"><div><h1>{t('ASCII Studio', 'ASCII スタジオ')}<span className="cursor-mark" aria-hidden="true" /></h1><p>Turn anything into ASCII.</p></div>
        <div className="ramp"><span>{t('Character ramp', '文字の階調')}</span><div className="ramp-cells" aria-label={shownRamp.join('')}>{shownRamp.map((glyph, i) => <b key={i} style={{ color: settings.ink, opacity: 0.4 + 0.6 * i / Math.max(1, shownRamp.length - 1) }}>{glyph || ' '}</b>)}</div></div>
      </div>
      {input.error && <div role="alert" className="error-banner"><AlertCircle size={17} /><span>{input.error}</span><button className="icon-button" aria-label={t('Dismiss error', '閉じる')} onClick={() => input.setError('')}><X size={15} /></button></div>}
      <div className="studio-grid">
        <aside className="sidebar">
          <SourcePanel input={input} thumbnail={preview.thumbnail} locked={!!job} t={t} />
          <SettingsPanel settings={settings} change={delta => setSettings(s => ({ ...s, ...delta }))} reset={() => { setSettings({ ...defaults }); setNotice(t('Render settings reset', '設定をリセットしました')) }} locked={!!job} t={t} />
        </aside>
        <div className="output-column">
          <section ref={previewPanel} className={'panel preview-panel' + (expanded ? ' expanded' : '')} aria-label={t('Preview', 'プレビュー')}>
            <div className="preview-head">
              <h2 className="panel-title"><Scan />{t('Output preview', '出力プレビュー')}</h2>
              <div className="preview-tools"><div className="view-tabs">{(['ascii', 'original'] as const).map(mode => <button key={mode} aria-pressed={view === mode} className={view === mode ? 'selected' : ''} onClick={() => setView(mode)}>{mode === 'ascii' ? 'ASCII' : t('Original', '元の画像')}</button>)}</div>
              <button className="icon-button expand-button" onClick={expand} aria-label={expanded ? t('Exit fullscreen', '全画面を終了') : t('Fullscreen', '全画面表示')} title={t('Fullscreen', '全画面表示')}>{expanded ? <Minimize size={16} /> : <Expand size={16} />}</button></div>
            </div>
            <div className="stage">
              <span className="registration top-left" /><span className="registration top-right" /><span className="registration bottom-left" /><span className="registration bottom-right" />
              <div className="canvas-wrap"><canvas ref={preview.ascii} hidden={!showCanvas || view !== 'ascii'} aria-label={t('ASCII artwork', 'ASCIIアート')} /><canvas ref={preview.original} hidden={!showCanvas || view !== 'original'} aria-label={t('Original media', '元のメディア')} /></div>
              {!showCanvas && <div className="empty-state">{input.loading || media ? <LoaderCircle className="spin" /> : input.tab === 'file' ? <FileImage /> : <Camera />}
                <strong>{input.loading || media ? t('Preparing preview…', 'プレビューを準備中…') : input.tab === 'file' ? t('Choose a file to preview', 'ファイルを選択してください') : t('Camera is off', 'カメラは停止中です')}</strong>
                {!input.loading && !media && <button className="text-action" onClick={input.tab === 'file' ? input.demo : input.startCamera}>{input.tab === 'file' ? t('Open sample image', 'サンプル画像を開く') : t('Start camera', 'カメラを開始')}</button>}</div>}
              {showCanvas && <span className="canvas-mode"><span className="little-cross">+</span>{view === 'ascii' ? settings.mode : t('Original', '元の画像')}</span>}
            </div>
            {media && media.duration > 0 && <div className="playbar"><button disabled={!!job} className="icon-button" onClick={() => preview.setPlaying(!preview.playing)} aria-label={preview.playing ? t('Pause', '一時停止') : t('Play', '再生')}>{preview.playing ? <Pause size={15} /> : <Play size={15} />}</button>
              <input type="range" aria-label={t('Playback position', '再生位置')} disabled={!!job} min={0} max={media.duration} step={0.01} value={preview.time} onChange={e => preview.seek(+e.target.value)} /><small>{clock(preview.time)} / {clock(media.duration)}</small></div>}
            <div className="preview-status"><div><span className={'status-dot' + (showCanvas ? '' : ' idle')} /><span>{showCanvas ? t('Rendered', '描画済み') : t('Waiting', '待機中')}</span>{preview.frame && <><i /> <span className="dimension">{preview.frame.columns} × {preview.frame.rows} {t('chars', '文字')}</span></>}</div>
              <button disabled={!showCanvas} className="copy-button" onClick={copyText}><Copy size={14} />{t('Copy text', 'テキストをコピー')}</button>
            </div>
          </section>
          <section className="panel export-panel">
            <div className="export-heading"><span className="export-icon"><FileDown size={20} /></span><div><h2>{t('Export', '書き出し')}</h2><small>{job === 'record' ? t('Recording', '録画中') + ' ' + clock(progress) : job ? t('Encoding', '処理中') + ' ' + Math.round(progress * 100) + '%' : t('Save your ASCII artwork', 'ASCIIアートを保存')}</small></div></div>
            <div className="export-actions"><div className="select-wrap export-select"><select aria-label={t('Export format', '出力形式')} disabled={!!job || !showCanvas} value={selectedFormat} onChange={e => setFormat(e.target.value as Format)}>{allowed.map(f => <option key={f}>{f}</option>)}</select><ChevronDown size={14} /></div>
              {job ? <button className="download-button" onClick={() => abort.current?.abort()}><Square size={15} />{job === 'record' ? t('Stop & save', '停止して保存') : t('Cancel', 'キャンセル')}</button> :
                <button className="download-button" disabled={!showCanvas || input.loading} onClick={save}>{media?.kind === 'camera' && selectedFormat === 'WebM' ? <Camera size={17} /> : <Download size={17} />}{media?.kind === 'camera' && selectedFormat === 'WebM' ? t('Record', '録画') : t('Download', 'ダウンロード')}</button>}
            </div>
          </section>
        </div>
      </div>
      <footer><span><ShieldCheck size={14} />{t('Your files stay on your device.', 'ファイルはお使いの端末内で処理されます。')}</span><span className="version">any2ascii <i>/</i> v1.0.0</span></footer>
    </main>
    {guide && <Guide close={() => setGuide(false)} t={t} />}
    {notice && <div role="status" className="toast"><Check size={15} />{notice}</div>}
  </div>
}
