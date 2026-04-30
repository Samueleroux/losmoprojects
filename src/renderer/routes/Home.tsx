import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import type { Project } from '../lib/schema'
import { ProjectTable } from '../components/ProjectTable'
import { Search, Plus, Upload, ExternalLink, Settings, Download } from 'lucide-react'

export function Home() {
  const navigate = useNavigate()
  const [projects, setProjects] = useState<Project[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [sheetName, setSheetName] = useState<string | null>(null)
  const [importingLosmo, setImportingLosmo] = useState(false)

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    setLoading(true)
    try {
      const [url, projs] = await Promise.all([
        api.settings.getSheetUrl(),
        api.sheets.listProjects()
      ])
      setProjects(projs)
      if (url) {
        const m = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/)
        setSheetName(m ? m[1].slice(0, 20) + '…' : url)
      }
    } catch {
      // offline: projects already set from cache via IPC handler
    } finally {
      setLoading(false)
    }
  }

  const handleNewProject = async () => {
    try {
      const project = await api.sheets.createProject()
      navigate(`/questionnaire/${project.id}?from=0`)
    } catch (e) {
      alert('Erreur : ' + String(e))
    }
  }

  const handleImportLosmo = async () => {
    setImportingLosmo(true)
    try {
      const fixtures = await api.fixtures.getLosmoProjects()
      await api.sheets.bulkImport(fixtures)
      await loadData()
    } catch (e) {
      alert('Erreur : ' + String(e))
    } finally {
      setImportingLosmo(false)
    }
  }

  return (
    <div className="flex flex-col h-screen">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">Losmo Logger</h1>
            {sheetName && (
              <p className="text-xs text-gray-400 mt-0.5">{sheetName}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              className="btn-ghost text-sm"
              onClick={() => api.shell.openSheetInBrowser()}
            >
              <ExternalLink className="w-4 h-4" /> Ouvrir dans Sheets
            </button>
            <button
              className="btn-ghost text-sm"
              onClick={() => navigate('/settings')}
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Toolbar */}
      <div className="bg-white border-b border-gray-100 px-6 py-3 flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            className="input pl-9"
            placeholder="Rechercher un projet, client…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <button className="btn-primary" onClick={handleNewProject}>
          <Plus className="w-4 h-4" /> Nouveau projet
        </button>
        <button className="btn-secondary" onClick={() => navigate('/import')}>
          <Upload className="w-4 h-4" /> Importer
        </button>
      </div>

      {/* Content */}
      <main className="flex-1 overflow-auto px-6 py-6">
        {loading ? (
          <div className="text-center py-16 text-gray-400">Chargement…</div>
        ) : projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <p className="text-gray-500 text-lg">Aucun projet pour l'instant.</p>
            <button
              className="btn-primary"
              onClick={handleImportLosmo}
              disabled={importingLosmo}
            >
              <Download className="w-4 h-4" />
              {importingLosmo ? 'Import…' : 'Importer la sélection Losmo (16 projets)'}
            </button>
          </div>
        ) : (
          <div className="card p-6">
            <ProjectTable
              projects={projects}
              search={search}
              onSelect={p => navigate(`/questionnaire/${p.id}?from=0`)}
            />
          </div>
        )}
      </main>
    </div>
  )
}
