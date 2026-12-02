import type { CSSProperties } from 'react'
import { Check, ChevronDown, Droplet, RotateCcw } from 'lucide-react'
import { defaults, modes, usesSourceColors, type Mode, type Settings } from '../../entities/ascii'

function Slider({ label, value, min, max, step, output, onChange }: {
  label: string; value: number; min: number; max: number; step: number; output: string; onChange: (n: number) => void
}) {
  return <label className="slider-control">
    <span className="control-label">{label}<output>{output}</output></span>
    <input type="range" min={min} max={max} step={step} value={value} aria-label={label}
      style={{ '--fill': (value - min) / (max - min) * 100 + '%' } as CSSProperties}
      onChange={e => onChange(Number(e.target.value))} />
  </label>
}

const inks = [
  { color: defaults.ink, name: 'Paper' }, { color: '#b9f584', name: 'Phosphor' },
  { color: '#ffc477', name: 'Amber' }, { color: '#96ccff', name: 'Ice' },
  { color: '#e2adf7', name: 'Orchid' },
]

export function SettingsPanel({ settings, change, reset, locked }: {
  settings: Settings; change: (delta: Partial<Settings>) => void; reset: () => void; locked: boolean
}) {
  const fullColor = usesSourceColors(settings)
  function colorStyle(sourceColors: boolean) {
    let mode = settings.mode
    if (mode === 'Classic ASCII' && sourceColors) mode = 'Color ASCII'
    if (mode === 'Color ASCII' && !sourceColors) mode = 'Classic ASCII'
    change({ mode, sourceColors })
  }
  function chooseMode(mode: Mode) {
    change({ mode, sourceColors: mode === 'Color ASCII' || (mode !== 'Classic ASCII' && fullColor) })
  }
  return <section className="settings-section">
    <div className="section-heading">
      <h2>Conversion</h2>
      <button className="icon-button" title="Reset settings" aria-label="Reset settings" disabled={locked} onClick={reset}><RotateCcw size={16} /></button>
    </div>
    <fieldset disabled={locked}>
      <label className="select-field"><span>Mode</span><span className="select-shell"><select value={settings.mode} onChange={e => chooseMode(e.target.value as Mode)}>{modes.map(mode => <option key={mode}>{mode}</option>)}</select><ChevronDown size={14} /></span></label>
      {settings.mode === 'Custom' && <label className="custom-set">Character set · light to dense<input maxLength={180} value={settings.characters} onChange={e => change({ characters: e.target.value })} /></label>}
      <div className="field-caption">Ink</div>
      <div className="color-options" role="group" aria-label="Color style">
        <button className={fullColor ? 'selected' : ''} aria-pressed={fullColor} onClick={() => colorStyle(true)}><span className="rgb-mark"><i /><i /><i /></span>Source colors</button>
        <button className={!fullColor ? 'selected' : ''} aria-pressed={!fullColor} onClick={() => colorStyle(false)}><span className="mono-dot" />Single ink</button>
      </div>
      <Slider label="Columns" min={40} max={240} step={1} value={settings.columns} output={String(settings.columns)} onChange={columns => change({ columns })} />
      <Slider label="Contrast" min={0.5} max={2} step={0.05} value={settings.contrast} output={settings.contrast.toFixed(2) + '×'} onChange={contrast => change({ contrast })} />
      {fullColor ? <Slider label="Saturation" min={0} max={2} step={0.05} value={settings.saturation} output={Math.round(settings.saturation * 100) + '%'} onChange={saturation => change({ saturation })} /> :
        <div className="control-label ink-control">Ink color<div className="swatches">{inks.map(ink =>
          <button key={ink.color} style={{ background: ink.color }} aria-label={ink.name} title={ink.name} aria-pressed={settings.ink === ink.color} onClick={() => change({ ink: ink.color })}>{ink.color === settings.ink && <Check size={12} />}</button>
        )}<label className="custom-ink" title="Custom ink"><Droplet size={14} /><input type="color" aria-label="Custom ink" value={settings.ink} onChange={e => change({ ink: e.target.value })} /></label></div></div>}
      <label className="invert-row"><span>Invert brightness</span><input type="checkbox" role="switch" checked={settings.inverted} onChange={e => change({ inverted: e.target.checked })} /></label>
    </fieldset>
  </section>
}
