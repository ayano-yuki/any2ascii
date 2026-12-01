import { useRef, useState, type CSSProperties } from 'react'
import { Aperture, Camera, Check, ChevronDown, FileImage, FolderOpen, Image as ImageIcon, Play, RotateCcw, SlidersHorizontal, Type, Upload, X } from 'lucide-react'
import { defaults, modes, type Settings } from '../../entities/ascii/engine'
import { useMedia } from './useMedia'

export type Translate = (english: string, japanese: string) => string
type MediaState = ReturnType<typeof useMedia>

export function SourcePanel({ input, thumbnail, locked, t }: { input: MediaState; thumbnail: string; locked: boolean; t: Translate }) {
  const picker = useRef<HTMLInputElement>(null)
  const [drag, setDrag] = useState(false)
  const media = input.media
  return <section className="panel source-panel">
    <h2 className="panel-title"><FolderOpen />{t('Input source', '入力ソース')}</h2>
    <div className="source-tabs">
      <button className={input.tab === 'file' ? 'selected' : ''} aria-pressed={input.tab === 'file'} disabled={locked} onClick={() => input.changeTab('file')}><FileImage />{t('Media file', 'ファイル')}</button>
      <button className={input.tab === 'camera' ? 'selected' : ''} aria-pressed={input.tab === 'camera'} disabled={locked} onClick={() => input.changeTab('camera')}><Camera />{t('Webcam', 'カメラ')}</button>
    </div>
    {input.tab === 'file' ? <>
      <input ref={picker} type="file" className="sr-only" tabIndex={-1} aria-label={t('Upload media', 'ファイルを開く')} accept=".png,.jpg,.jpeg,.webp,.svg,.gif,.mp4,.webm,.mov" disabled={locked} onChange={e => {
        const file = e.target.files?.[0]
        if (file) void input.upload(file)
        e.target.value = ''
      }} />
      <button className={'drop-zone' + (drag ? ' dragging' : '')} disabled={locked} onClick={() => picker.current?.click()}
        onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); if (!locked && e.dataTransfer.files[0]) void input.upload(e.dataTransfer.files[0]) }}>
        <Upload size={22} strokeWidth={1.65} /><span>{t('Drop media here or ', 'ファイルをドロップ、または')}<u>{t('browse', '選択')}</u></span>
        <small>{t('Images, GIFs, and videos', '画像・GIF・動画')}</small>
      </button>
    </> : <button disabled={locked || input.loading} className="drop-zone camera-zone" onClick={media ? input.clear : input.startCamera}>
      {media ? <Aperture /> : <Camera />}<span>{media ? t('Stop camera', 'カメラを停止') : t('Start camera', 'カメラを開始')}</span>
      <small>{t('Live ASCII capture', 'リアルタイムASCII変換')}</small>
    </button>}
    {media ? <div className="source-file">
      <span className="thumbnail">{thumbnail ? <img src={thumbnail} alt="" /> : <ImageIcon size={18} />}</span>
      <div className="file-meta"><strong title={media.name}>{media.name}</strong><small>{media.width} × {media.height}<i>·</i>{media.kind === 'camera' ? 'LIVE' : media.name.split('.').pop()?.toUpperCase()}</small></div>
      <button className="icon-button remove-file" disabled={locked} onClick={input.clear} title={t('Remove source', '入力を解除')} aria-label={t('Remove source', '入力を解除')}><X size={15} /></button>
    </div> : input.tab === 'file' && <button className="text-action sample-button" disabled={input.loading || locked} onClick={input.demo}><Play size={13} />{t('Load sample image', 'サンプル画像を開く')}</button>}
  </section>
}

const swatches = [
  { color: defaults.ink, name: 'Phosphor', jp: '蛍光グリーン' },
  { color: '#e5e8df', name: 'Paper', jp: 'ホワイト' },
  { color: '#ffc477', name: 'Amber', jp: 'アンバー' },
  { color: '#96ccff', name: 'Ice', jp: 'アイスブルー' },
  { color: '#e2adf7', name: 'Orchid', jp: 'オーキッド' },
]

function Slider({ label, value, min, max, step, output, onChange }: { label: string; value: number; min: number; max: number; step: number; output: string; onChange: (n: number) => void }) {
  return <label className="slider-control">
    <span className="control-label"><span>{label}</span><output>{output}</output></span>
    <input type="range" min={min} max={max} step={step} value={value} aria-label={label}
      style={{ '--fill': (value - min) / (max - min) * 100 + '%' } as CSSProperties} onChange={e => onChange(Number(e.target.value))} />
  </label>
}

export function SettingsPanel({ settings, change, reset, locked, t }: { settings: Settings; change: (delta: Partial<Settings>) => void; reset: () => void; locked: boolean; t: Translate }) {
  return <section className="panel settings-panel">
    <div className="section-heading"><h2 className="panel-title"><SlidersHorizontal />{t('Render settings', 'レンダリング設定')}</h2>
      <button className="icon-button" title={t('Reset settings', '設定をリセット')} aria-label={t('Reset settings', '設定をリセット')} disabled={locked} onClick={reset}><RotateCcw size={15} /></button>
    </div>
    <fieldset disabled={locked} className="settings-body">
      <label className="mode-control"><span className="control-label">{t('Conversion mode', '変換モード')}</span>
        <span className="select-wrap"><Type size={16} /><select value={settings.mode} onChange={e => change({ mode: e.target.value as Settings['mode'] })}>{modes.map(mode => <option key={mode}>{mode}</option>)}</select><ChevronDown size={14} /></span>
      </label>
      {settings.mode === 'Custom' && <label className="custom-set">{t('Character set · light to dense', '文字セット（薄い順）')}<input maxLength={180} value={settings.characters} onChange={e => change({ characters: e.target.value })} /></label>}
      <Slider label={t('Columns', '列数')} min={40} max={240} step={1} value={settings.columns} output={String(settings.columns)} onChange={columns => change({ columns })} />
      <Slider label={t('Contrast', 'コントラスト')} min={0.5} max={2} step={0.05} value={settings.contrast} output={settings.contrast.toFixed(2) + '×'} onChange={contrast => change({ contrast })} />
      <div className="ink-control"><span>{t('Ink color', '文字色')}</span>{settings.mode === 'Color ASCII' ? <small>{t('Source colors', '元の画像の色')}</small> : <div className="swatches">{swatches.map(s =>
        <button key={s.color} type="button" style={{ '--swatch': s.color } as CSSProperties} className={settings.ink === s.color ? 'chosen' : ''} aria-label={t(s.name, s.jp)} title={t(s.name, s.jp)} aria-pressed={settings.ink === s.color} onClick={() => change({ ink: s.color })}>{settings.ink === s.color && <Check size={12} strokeWidth={3} />}</button>
      )}</div>}</div>
      <label className="invert-row"><span>{t('Invert brightness', '明暗を反転')}</span><input type="checkbox" role="switch" checked={settings.inverted} onChange={e => change({ inverted: e.target.checked })} /><span aria-hidden="true" className="switch-track" /></label>
    </fieldset>
  </section>
}
