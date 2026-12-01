import { useEffect, useRef, useState } from 'react'
import { loadDemo, openCamera, openFile, samples, type Demo } from '../../features/media'
import type { Media } from '../../entities/media'

export function useMedia() {
  const [file, setFile] = useState<Media | null>(null)
  const [fileSample, setFileSample] = useState<Demo | null>(null)
  const [camera, setCamera] = useState<Media | null>(null)
  const [tab, setTab] = useState<'file' | 'camera'>('file')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const generation = useRef(0)
  const fileRef = useRef<Media | null>(null), cameraRef = useRef<Media | null>(null)

  async function load(factory: () => Promise<Media>, destination: 'file' | 'camera', sample: Demo | null = null) {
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
        setFileSample(sample)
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
    void load(loadDemo, 'file', samples[0])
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
      setFileSample(null)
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
    sample: tab === 'file' ? fileSample : null,
    upload(source: File) {
      changeTab('file')
      return load(() => openFile(source), 'file')
    },
    demo(sample: Demo = samples[0]) {
      changeTab('file')
      return load(() => loadDemo(sample), 'file', sample)
    },
    startCamera: () => load(openCamera, 'camera'),
  }
}
