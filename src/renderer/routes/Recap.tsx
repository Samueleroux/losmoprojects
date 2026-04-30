import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useSyncQueue } from '../lib/useSyncQueue'
import type { Project, SchemaQuestion, FieldKey } from '../lib/schema'
import { QuestionInput } from '../components/QuestionInput'
import { ProgressBar } from '../components/ProgressBar'
import { SaveIndicator } from '../components/SaveIndicator'
import { ExternalLink, Plus, Home, ChevronDown } from 'lucide-react'

export function Recap() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [project, setProject] = useState<Project | null>(null)
  const [schema, setSchema] = useState<SchemaQuestion[]>([])
  const [editing, setEditing] = useState<{ key: FieldKey; value: string } | null>(null)
  const [loading, setLoading] = useState(true)

  const { saveState, enqueue, retry } = useSyncQueue({
    onProjectUpdated: setProject
  })

  useEffect(() => {
    Promise.all([api.schema.get(), api.sheets.getProject(id!)]).then(([s, p]) => {
      setSchema(s)
      setProject(p)
      setLoading(false)
    })
  }, [id])

  const sections = [...new Set(schema.map(q => q.section))]

  const handleEdit = (key: FieldKey) => {
    if (!project) return
    setEditing({ key, value: project.fields[key] ?? '' })
  }

  const handleSave = () => {
    if (!project || !editing) return
    enqueue({ projectId: project.id, key: editing.key, value: editing.value })
    setEditing(null)
  }

  const handleNewProject = async () => {
    try {
      const p = await api.sheets.createProject()
      navigate(`/questionnaire/${p.id}?from=0`)
    } catch (e) {
      alert(String(e))
    }
  }

  if (loading || !project) {
    return <div className="flex items-center justify-center h-full text-gray-400">Chargement…</div>
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">{project.fields.nom || 'Projet sans nom'}</h1>
          <div className="flex items-center gap-3 mt-2">
            <span className={`text-sm font-medium px-2 py-0.5 rounded-full ${
              project.statut === 'complété' ? 'bg-green-100 text-green-700' :
              project.statut === 'en cours' ? 'bg-amber-100 text-amber-700' :
              'bg-gray-100 text-gray-600'
            }`}>
              {project.statut === 'complété' ? 'Statut : complété' : `Statut : en cours (${project.pct_complete}%)`}
            </span>
            <SaveIndicator state={saveState} onRetry={retry} />
          </div>
          <ProgressBar value={project.pct_complete} className="mt-3 max-w-xs" />
        </div>
      </div>

      {/* Sections */}
      {sections.map(section => {
        const questions = schema.filter(q => q.section === section)
        return (
          <div key={section} className="card mb-6">
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">{section}</h2>
            </div>
            <div className="divide-y divide-gray-50">
              {questions.map(q => {
                const val = project.fields[q.key]
                const isEditing = editing?.key === q.key
                return (
                  <div key={q.key} className="px-6 py-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <p className="text-xs text-gray-400 mb-1">{q.label}</p>
                        {isEditing ? (
                          <div className="flex flex-col gap-2">
                            <QuestionInput
                              question={q}
                              value={editing.value}
                              onChange={v => setEditing({ key: q.key, value: v })}
                              onSubmit={handleSave}
                            />
                            <div className="flex gap-2">
                              <button className="btn-primary text-sm" onClick={handleSave}>
                                Enregistrer
                              </button>
                              <button className="btn-ghost text-sm" onClick={() => setEditing(null)}>
                                Annuler
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            className="text-left w-full hover:bg-gray-50 -mx-1 px-1 py-0.5 rounded transition-colors"
                            onClick={() => handleEdit(q.key)}
                          >
                            {val ? (
                              <span className="text-gray-900">{val}</span>
                            ) : (
                              <span className="text-gray-300 italic text-sm">Non renseigné — cliquer pour éditer</span>
                            )}
                          </button>
                        )}
                      </div>
                      {!isEditing && (
                        <button
                          className="text-gray-300 hover:text-gray-600 transition-colors mt-1"
                          onClick={() => handleEdit(q.key)}
                        >
                          <ChevronDown className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}

      {/* Footer actions */}
      <div className="flex gap-3 pt-4">
        <button className="btn-primary" onClick={handleNewProject}>
          <Plus className="w-4 h-4" /> Nouveau projet
        </button>
        <button className="btn-secondary" onClick={() => api.shell.openSheetInBrowser()}>
          <ExternalLink className="w-4 h-4" /> Ouvrir dans Google Sheets
        </button>
        <button className="btn-ghost" onClick={() => navigate('/')}>
          <Home className="w-4 h-4" /> Accueil
        </button>
      </div>
    </div>
  )
}
