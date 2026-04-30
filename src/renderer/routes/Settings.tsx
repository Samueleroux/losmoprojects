import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { isValidSheetUrl } from '../lib/validators'
import { ExternalLink, LogOut, RefreshCw, Database, Download } from 'lucide-react'

export function Settings() {
  const navigate = useNavigate()
  const [sheetUrl, setSheetUrl] = useState('')
  const [savedUrl, setSavedUrl] = useState<string | null>(null)
  const [connected, setConnected] = useState(false)
  const [urlError, setUrlError] = useState('')
  const [initResult, setInitResult] = useState<{ ok: boolean; created: string[] } | null>(null)
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<{ created: number; updated: number } | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([api.auth.isConnected(), api.settings.getSheetUrl()]).then(([conn, url]) => {
      setConnected(conn)
      setSavedUrl(url)
      if (url) setSheetUrl(url)
      setLoading(false)
    })
  }, [])

  const handleSaveUrl = async () => {
    if (!isValidSheetUrl(sheetUrl)) {
      setUrlError('URL invalide. Format attendu : https://docs.google.com/spreadsheets/d/…')
      return
    }
    setUrlError('')
    await api.settings.setSheetUrl(sheetUrl)
    setSavedUrl(sheetUrl)
  }

  const handleLogin = async () => {
    try {
      await api.auth.login()
      setConnected(true)
    } catch (e) {
      alert('Erreur de connexion : ' + String(e))
    }
  }

  const handleLogout = async () => {
    await api.auth.logout()
    setConnected(false)
  }

  const handleInit = async () => {
    try {
      const result = await api.sheets.init()
      setInitResult(result)
    } catch (e) {
      alert('Erreur : ' + String(e))
    }
  }

  const handleImportLosmo = async () => {
    setImporting(true)
    try {
      const projects = await api.fixtures.getLosmoProjects()
      const result = await api.sheets.bulkImport(projects)
      setImportResult(result)
    } catch (e) {
      alert('Erreur import : ' + String(e))
    } finally {
      setImporting(false)
    }
  }

  const handleReset = async () => {
    if (!confirm('Réinitialiser tous les paramètres ?')) return
    await api.auth.logout()
    await api.settings.setSheetUrl('')
    setConnected(false)
    setSavedUrl(null)
    setSheetUrl('')
  }

  if (loading) return <div className="flex items-center justify-center h-full text-gray-400">Chargement…</div>

  const urlValid = isValidSheetUrl(sheetUrl)

  return (
    <div className="max-w-2xl mx-auto px-6 py-10">
      <h1 className="text-2xl font-bold mb-8">Paramètres</h1>

      {/* Sheet URL */}
      <section className="card p-6 mb-6">
        <h2 className="font-semibold mb-4 flex items-center gap-2">
          <Database className="w-4 h-4" /> Google Sheet
        </h2>
        <div className="flex gap-2">
          <input
            className="input flex-1"
            type="url"
            placeholder="https://docs.google.com/spreadsheets/d/…"
            value={sheetUrl}
            onChange={e => { setSheetUrl(e.target.value); setUrlError('') }}
          />
          <button className="btn-primary" onClick={handleSaveUrl} disabled={!urlValid}>
            Enregistrer
          </button>
        </div>
        {urlError && <p className="text-red-500 text-sm mt-2">{urlError}</p>}
        {savedUrl && (
          <p className="text-green-600 text-sm mt-2">✓ Sheet configurée</p>
        )}
      </section>

      {/* Auth */}
      <section className="card p-6 mb-6">
        <h2 className="font-semibold mb-4">Connexion Google</h2>
        {!connected ? (
          <button className="btn-primary" onClick={handleLogin}>
            Se connecter à Google
          </button>
        ) : (
          <div className="flex items-center gap-4">
            <span className="text-green-600 font-medium">✓ Connecté</span>
            <button className="btn-secondary" onClick={handleLogout}>
              <LogOut className="w-4 h-4" /> Déconnecter
            </button>
          </div>
        )}
      </section>

      {/* Init sheet */}
      {connected && savedUrl && (
        <section className="card p-6 mb-6">
          <h2 className="font-semibold mb-4">Initialiser le sheet</h2>
          <button className="btn-secondary" onClick={handleInit}>
            <RefreshCw className="w-4 h-4" /> Initialiser le sheet
          </button>
          {initResult && (
            <p className="text-sm mt-3 text-gray-600">
              {initResult.created.length === 0
                ? '✓ Sheet déjà initialisé'
                : `Onglets créés : ${initResult.created.join(', ')}`}
            </p>
          )}
        </section>
      )}

      {/* Import Losmo */}
      {connected && savedUrl && (
        <section className="card p-6 mb-6">
          <h2 className="font-semibold mb-2">Importer la sélection Losmo (16 projets)</h2>
          <p className="text-sm text-gray-500 mb-4">
            Importe les 16 projets préremplis dans votre Google Sheet.
          </p>
          <button className="btn-primary" onClick={handleImportLosmo} disabled={importing}>
            <Download className="w-4 h-4" />
            {importing ? 'Import en cours…' : 'Importer la sélection Losmo'}
          </button>
          {importResult && (
            <p className="text-sm mt-3 text-green-600">
              ✓ {importResult.created} créé(s), {importResult.updated} mis à jour
            </p>
          )}
        </section>
      )}

      {/* Actions */}
      <div className="flex gap-3">
        {savedUrl && connected && (
          <button className="btn-secondary" onClick={() => navigate('/')}>
            <ExternalLink className="w-4 h-4" /> Retour à l'accueil
          </button>
        )}
        <button className="btn-danger" onClick={handleReset}>
          Réinitialiser
        </button>
      </div>
    </div>
  )
}
