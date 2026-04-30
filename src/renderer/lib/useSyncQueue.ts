import { useRef, useState, useCallback, useEffect } from 'react'
import { api } from './api'
import type { FieldKey, Project } from './schema'
import type { SaveState } from '../components/SaveIndicator'

interface PendingSave {
  projectId: string
  key: FieldKey
  value: string
}

interface UseSyncQueueOptions {
  onProjectUpdated?: (project: Project) => void
}

export function useSyncQueue({ onProjectUpdated }: UseSyncQueueOptions = {}) {
  const queueRef = useRef<PendingSave[]>([])
  const processingRef = useRef(false)
  const [saveState, setSaveState] = useState<SaveState>('idle')

  const processQueue = useCallback(async () => {
    if (processingRef.current || queueRef.current.length === 0) return
    processingRef.current = true
    setSaveState('saving')

    while (queueRef.current.length > 0) {
      const item = queueRef.current.shift()!
      try {
        const updated = await api.sheets.saveField(item.projectId, item.key, item.value)
        onProjectUpdated?.(updated)
      } catch {
        // Put back at front and stop — will retry on next enqueue
        queueRef.current.unshift(item)
        setSaveState('error')
        processingRef.current = false
        return
      }
    }

    setSaveState('saved')
    processingRef.current = false
  }, [onProjectUpdated])

  const enqueue = useCallback((save: PendingSave) => {
    // Coalesce: keep only the latest value for each (projectId, key) pair
    queueRef.current = queueRef.current.filter(
      s => !(s.projectId === save.projectId && s.key === save.key)
    )
    queueRef.current.push(save)
    processQueue()
  }, [processQueue])

  const retry = useCallback(() => {
    processQueue()
  }, [processQueue])

  // Flush on unmount — fire and forget any remaining items
  useEffect(() => {
    return () => {
      if (queueRef.current.length > 0 && !processingRef.current) {
        processQueue()
      }
    }
  }, [processQueue])

  const hasPending = () => queueRef.current.length > 0 || processingRef.current

  return { saveState, enqueue, retry, hasPending }
}
