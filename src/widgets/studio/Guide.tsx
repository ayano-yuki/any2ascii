import { useEffect, useRef } from 'react'
import { BookOpen, X } from 'lucide-react'
import type { Translate } from './Controls'

export function Guide({ close, t }: { close: () => void; t: Translate }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const dialog = ref.current!; dialog.showModal(); return () => dialog.close() }, [])
  return <dialog className="guide" ref={ref} onCancel={close} onClick={e => { if (e.target === ref.current) close() }}>
    <div className="guide-inner">
      <div className="section-heading"><h2 className="panel-title"><BookOpen />{t('Format guide', '対応形式')}</h2><button className="icon-button" onClick={close} aria-label={t('Close guide', '閉じる')}><X size={18} /></button></div>
      <table><thead><tr>{[t('Source', '種類'), t('Input', '入力'), t('Export', '出力')].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>
        <tr><th>{t('Image', '画像')}</th><td>PNG, JPEG, WebP, SVG</td><td>PNG, SVG, TXT</td></tr>
        <tr><th>GIF</th><td>GIF</td><td>GIF, WebM</td></tr>
        <tr><th>{t('Video', '動画')}</th><td>MP4, WebM, MOV</td><td>MP4, WebM, GIF</td></tr>
        <tr><th>{t('Webcam', 'カメラ')}</th><td>{t('Camera feed', 'Webカメラ')}</td><td>PNG, WebM</td></tr>
      </tbody></table>
      <p>{t('Video formats depend on the codecs available in your browser. Animation exports contain the rendered frames without audio.', '動画の対応形式はブラウザのコーデックに依存します。アニメーションには変換後の映像のみを書き出します。')}</p>
      <p>{t('For custom character sets, arrange characters from lightest to densest. A space makes a fully dark cell.', 'Customでは文字を薄い順に並べてください。先頭に空白を入れると、暗部を空白で表現できます。')}</p>
    </div>
  </dialog>
}
