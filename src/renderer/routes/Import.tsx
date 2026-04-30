import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import type { FieldKey, SchemaQuestion, Project } from '../lib/schema'
import { MappingPanel } from '../components/MappingPanel'
import { applyMappingToRowsRenderer } from '../lib/importerRenderer'
import { Upload, ChevronRight, Check, ArrowLeft } from 'lucide-react'

type Step = 1 | 2 | 3

export function Import() {
  const navigate = useNavigate()
  const fileRef = useRef<HTMLInputElement>(null)

  const [step, setStep] = useState<Step>(1)
  const [headers, setHeaders] = useState<string[]>([])
  const [rows, setRows] = useState<Record<string, string>[]>([])
  const [mapping, setMapping] = useState<Record<string, FieldKey | null>>({})
  const [schema, setSchema] = useState<SchemaQuestion[]>([])
  const [preview, setPreview] = useState<string[]>([])
  const [toImport, setToImport] = useState<Project[]>([])
  const [overwrite, setOverwrite] = useState(false)
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState<{ created: number; updated: number } | null>(null)
  const [error, setError] = useState('')

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError('')
    try {
      const [parsed, s, suggested] = await Promise.all([
        api.importer.parseFile((file as unknown as { path: string }).path),
        api.schema.get(),
        api.importer.suggestMapping([]) // placeholder
      ])
      void suggested
      const realSuggested = await api.importer.suggestMapping(parsed.headers)
      setHeaders(parsed.headers)
      setRows(parsed.rows)
      setSchema(s)
      setMapping(realSuggested)
      setStep(2)
    } catch (err) {
      setError('Erreur lors de la lecture du fichier : ' + String(err))
    }
  }

  const handlePreview = async () => {
    try {
      const existing = await api.sheets.listProjects()
      const maxNum = existing.reduce((max, p) => {
        const n = parseInt(p.id.replace('P', ''), 10)
        return isNaN(n) ? max : Math.max(max, n)
      }, 0)
      const { toCreate, toUpdate, preview: prev } = applyMappingToRowsRenderer(
        rows, mapping, existing, overwrite, maxNum + 1
      )
      setPreview(prev)
      setToImport([...toCreate, ...toUpdate])
      setStep(3)
    } catch (err) {
      setError('Erreur preview : ' + String(err))
    }
  }

  const handleConfirm = async () => {
    setImporting(true)
    try {
      const res = await api.sheets.bulkImport(toImport)
      setResult(res)
    } catch (err) {
      setError('Erreur import : ' + String(err))
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <div className="flex items-center gap-3 mb-8">
        <button className="btn-ghost p-2 -ml-2" onClick={() => navigate('/')}>
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold">Importer un fichier</h1>
          <p className="text-gray-500 text-sm">CSV ou JSON avec vos projets</p>
        </div>
      </div>

      {/* Steps indicator */}
      <div className="flex items-center gap-3 mb-8">
        {[1, 2, 3].map(s => (
          <div key={s} className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-medium ${
              step >= s ? 'bg-black text-white' : 'bg-gray-200 text-gray-500'
            }`}>{s}</div>
            {s < 3 && <ChevronRight className="w-4 h-4 text-gray-300" />}
          </div>
        ))}
        <span className="text-sm text-gray-500 ml-2">
          {step === 1 ? 'Sélectionner le fichier' : step === 2 ? 'Mapper les colonnes' : 'Confirmer'}
        </span>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 mb-6 text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Step 1: file picker */}
      {step === 1 && (
        <div className="card p-10 flex flex-col items-center gap-4">
          <Upload className="w-10 h-10 text-gray-300" />
          <p className="text-gray-500">Choisissez un fichier CSV ou JSON</p>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.json"
            className="hidden"
            onChange={handleFileChange}
          />
          <button className="btn-primary" onClick={() => fileRef.current?.click()}>
            Parcourir…
          </button>
        </div>
      )}

      {/* Step 2: mapping */}
      {step === 2 && (
        <div className="card p-6">
          <MappingPanel
            headers={headers}
            mapping={mapping}
            schema={schema}
            onChange={setMapping}
          />
          <div className="mt-6 flex items-center gap-4">
            <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
              <input
                type="checkbox"
                checked={overwrite}
                onChange={e => setOverwrite(e.target.checked)}
                className="rounded"
              />
              Écraser les champs déjà remplis
            </label>
            <button className="btn-primary ml-auto" onClick={handlePreview}>
              Aperçu <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: preview + confirm */}
      {step === 3 && !result && (
        <div className="card p-6">
          <h2 className="font-semibold mb-4">Aperçu ({preview.length} lignes)</h2>
          <div className="max-h-64 overflow-y-auto space-y-1 mb-6">
            {preview.map((line, i) => (
              <div key={i} className="text-sm text-gray-700 font-mono">
                {line.startsWith('création') ? (
                  <span className="text-green-700">+ {line}</span>
                ) : (
                  <span className="text-blue-700">↻ {line}</span>
                )}
              </div>
            ))}
          </div>
          <button className="btn-primary" onClick={handleConfirm} disabled={importing}>
            {importing ? 'Import en cours…' : `Confirmer l'import`}
          </button>
        </div>
      )}

      {/* Done */}
      {result && (
        <div className="card p-8 flex flex-col items-center gap-4">
          <Check className="w-10 h-10 text-green-500" />
          <p className="text-lg font-semibold">Import terminé !</p>
          <p className="text-gray-500">
            {result.created} créé(s), {result.updated} mis à jour
          </p>
          <button className="btn-primary" onClick={() => navigate('/')}>
            Retour à l'accueil
          </button>
        </div>
      )}
    </div>
  )
}
