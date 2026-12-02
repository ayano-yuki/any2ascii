import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Images } from 'lucide-react'
import { samples, sampleUrl, type Demo } from '../../features/media'

export function SampleMenu({ current, disabled, choose }: { current: Demo | null; disabled: boolean; choose: (sample: Demo) => void }) {
  const [open, setOpen] = useState(false)
  const wrapper = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => { if (!wrapper.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])
  return <div className="sample-menu" ref={wrapper} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}
    onKeyDown={e => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus() } }}>
    <button ref={trigger} className="tool-button" disabled={disabled} aria-expanded={open && !disabled} aria-controls="sample-options" onClick={() => setOpen(!open)}><Images size={16} />Samples<ChevronDown size={13} /></button>
    {open && !disabled && <div id="sample-options" className="sample-options" role="group" aria-label="Sample files">
      {samples.map(sample => <button key={sample.file} aria-pressed={sample === current} onClick={() => { choose(sample); setOpen(false); trigger.current?.focus() }}>
        <img src={sampleUrl(sample)} alt="" /><span>{sample.title}</span>{sample === current && <Check size={14} />}
      </button>)}
    </div>}
  </div>
}
