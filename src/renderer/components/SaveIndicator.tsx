import { useEffect, useState } from 'react'
import { Check, Loader2, AlertTriangle } from 'lucide-react'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

interface Props {
  state: SaveState
  onRetry?: () => void
}

export function SaveIndicator({ state, onRetry }: Props) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (state !== 'idle') {
      setVisible(true)
    }
    if (state === 'saved') {
      const t = setTimeout(() => setVisible(false), 2000)
      return () => clearTimeout(t)
    }
  }, [state])

  if (!visible) return null

  return (
    <div className="flex items-center gap-1.5 text-sm">
      {state === 'saving' && (
        <>
          <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
          <span className="text-gray-400">Sauvegarde…</span>
        </>
      )}
      {state === 'saved' && (
        <>
          <Check className="w-4 h-4 text-green-500" />
          <span className="text-green-600">Enregistré</span>
        </>
      )}
      {state === 'error' && (
        <>
          <AlertTriangle className="w-4 h-4 text-red-500" />
          <span className="text-red-600">Erreur</span>
          {onRetry && (
            <button onClick={onRetry} className="underline text-red-600 hover:text-red-700">
              Réessayer
            </button>
          )}
        </>
      )}
    </div>
  )
}
