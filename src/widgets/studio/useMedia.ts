import { useEffect, useRef, useState } from 'react'
import { loadDemo, openCamera, openFile } from '../../features/media/decoder'
import type { Media } from '../../features/media/types'

export function useMedia() {
  const [file, setFile] = useState<Media | null>(null)
  const [camera, setCamera] = useState<Media | null>(null)
  const [tab, setTab] = useState<'file' | 'camera'>('file')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const generation = useRef(0)
  const fileRef = useRef<Media | null>(null), cameraRef = useRef<Media | null>(null)

  async function load(factory: () => Promise<Media>, destination: 'file' | 'camera') {
    const id = ++generation.current
    setError('')
    setLoading(true)
    try {
      const next = await factory()
      if (id !== generation.current) { next.dispose(); return }
      if (destination === 'file') {
        fileRef.current?.dispose()
        fileRef.current = next
        setFile(next)
      } else {
        cameraRef.current?.dispose()
        cameraRef.current = next
        setCamera(next)
      }
    } catch (reason) {
      if (id === generation.current) setError(reason instanceof Error ? reason.message : String(reason))
    } finally { if (id === generation.current) setLoading(false) }
  }

  useEffect(() => {
    void load(loadDemo, 'file')
    return () => { generation.current++; fileRef.current?.dispose(); cameraRef.current?.dispose() }
  }, [])

  function clear() {
    generation.current++
    setLoading(false)
    setError('')
    if (tab === 'file') {
      fileRef.current?.dispose()
      fileRef.current = null
      setFile(null)
    } else {
      cameraRef.current?.dispose()
      cameraRef.current = null
      setCamera(null)
    }
  }

  function changeTab(next: typeof tab) {
    if (tab === next) return
    generation.current++
    setLoading(false)
    setError('')
    if (tab === 'camera') clear()
    setTab(next)
  }

  return {
    media: tab === 'file' ? file : camera, tab, changeTab, loading, error, setError, clear,
    upload: (source: File) => load(() => openFile(source), 'file'),
    demo: () => load(loadDemo, 'file'), startCamera: () => load(openCamera, 'camera'),
  }
}
