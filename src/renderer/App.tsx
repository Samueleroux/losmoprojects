import { useEffect, useState } from 'react'
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { api } from './lib/api'
import { Settings } from './routes/Settings'
import { Home } from './routes/Home'
import { Questionnaire } from './routes/Questionnaire'
import { Recap } from './routes/Recap'
import { Import } from './routes/Import'

function RequireSetup({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState<boolean | null>(null)

  useEffect(() => {
    Promise.all([api.auth.isConnected(), api.settings.getSheetUrl()]).then(
      ([connected, url]) => setReady(connected && !!url)
    )
  }, [])

  if (ready === null) return <div className="flex items-center justify-center h-full text-gray-400">Chargement…</div>
  if (!ready) return <Navigate to="/settings" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/settings" element={<Settings />} />
        <Route path="/" element={<RequireSetup><Home /></RequireSetup>} />
        <Route path="/questionnaire/:id" element={<RequireSetup><Questionnaire /></RequireSetup>} />
        <Route path="/recap/:id" element={<RequireSetup><Recap /></RequireSetup>} />
        <Route path="/import" element={<RequireSetup><Import /></RequireSetup>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  )
}
