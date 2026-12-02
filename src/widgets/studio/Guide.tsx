import { useEffect, useRef } from 'react'
import { BookOpen, X } from 'lucide-react'

export function Guide({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const dialog = ref.current!; dialog.showModal(); return () => dialog.close() }, [])
  return <dialog aria-labelledby="format-guide-heading" className="guide" ref={ref} onCancel={close} onClick={e => { if (e.target === ref.current) close() }}>
    <div className="guide-inner">
      <div className="section-heading"><h2 id="format-guide-heading" className="panel-title"><BookOpen />Format guide</h2><button className="icon-button" onClick={close} aria-label="Close guide"><X size={18} /></button></div>
      <table><thead><tr>{['Source', 'Input', 'Export'].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>
        <tr><th>Image</th><td>PNG, JPEG, WebP, SVG</td><td>PNG, SVG, TXT</td></tr>
        <tr><th>GIF</th><td>GIF</td><td>GIF, WebM</td></tr>
        <tr><th>Video</th><td>MP4, WebM, MOV</td><td>MP4, WebM, GIF</td></tr>
        <tr><th>Webcam</th><td>Camera feed</td><td>PNG, WebM</td></tr>
      </tbody></table>
      <p>Video formats depend on the codecs available in your browser. Animation exports contain the rendered frames without audio.</p>
      <p>For custom character sets, arrange characters from lightest to densest. A space makes a fully dark cell.</p>
    </div>
  </dialog>
}
