import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useSyncQueue } from '../lib/useSyncQueue'
import type { Project, SchemaQuestion, FieldKey } from '../lib/schema'
import { QuestionInput } from '../components/QuestionInput'
import { ProgressBar } from '../components/ProgressBar'
import { SaveIndicator } from '../components/SaveIndicator'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'

// Debounce delay for text/textarea inputs (ms)
const TEXT_DEBOUNCE = 800
const IMMEDIATE_TYPES = ['select', 'multi_select', 'switch']

export function Questionnaire() {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const [project, setProject] = useState<Project | null>(null)
  const [schema, setSchema] = useState<SchemaQuestion[]>([])
  const [currentIdx, setCurrentIdx] = useState(parseInt(searchParams.get('from') ?? '0', 10))
  const [localValue, setLocalValue] = useState('')
  const [showQuit, setShowQuit] = useState(false)
  const [loading, setLoading] = useState(true)

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const { saveState, enqueue, retry } = useSyncQueue({
    onProjectUpdated: setProject
  })

  useEffect(() => {
    Promise.all([api.schema.get(), api.sheets.getProject(id!)]).then(([s, p]) => {
      setSchema(s)
      setProject(p)
      const fromIdx = parseInt(searchParams.get('from') ?? '0', 10)
      setCurrentIdx(fromIdx)
      if (p && s[fromIdx]) setLocalValue(p.fields[s[fromIdx].key] ?? '')
      setLoading(false)
    })
  }, [id])

  // Sync localValue when question changes
  useEffect(() => {
    if (project && schema[currentIdx]) {
      setLocalValue(project.fields[schema[currentIdx].key] ?? '')
    }
    // Cancel any pending debounce when moving to a new question
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
  }, [currentIdx])

  const scheduleOrImmediateSave = useCallback((value: string, question: SchemaQuestion) => {
    if (!project) return
    const save = () => enqueue({ projectId: project.id, key: question.key as FieldKey, value })

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)

    if (IMMEDIATE_TYPES.includes(question.type)) {
      save()
    } else {
      debounceTimerRef.current = setTimeout(save, TEXT_DEBOUNCE)
    }
  }, [project, enqueue])

  const handleChange = useCallback((value: string) => {
    setLocalValue(value)
    if (schema[currentIdx]) scheduleOrImmediateSave(value, schema[currentIdx])
  }, [schema, currentIdx, scheduleOrImmediateSave])

  // Flush current field and navigate — no await, sync continues in background
  const flushAndGo = useCallback((nextIdx: number | 'recap') => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }
    // Enqueue latest value immediately (coalesces with any existing debounced save)
    if (project && schema[currentIdx]) {
      enqueue({ projectId: project.id, key: schema[currentIdx].key as FieldKey, value: localValue })
    }
    if (nextIdx === 'recap') navigate(`/recap/${id}`)
    else setCurrentIdx(nextIdx)
  }, [project, schema, currentIdx, localValue, enqueue, navigate, id])

  const handleNext = useCallback(() => {
    if (currentIdx + 1 >= schema.length) flushAndGo('recap')
    else flushAndGo(currentIdx + 1)
  }, [currentIdx, schema.length, flushAndGo])

  const handlePrev = useCallback(() => {
    if (currentIdx > 0) flushAndGo(currentIdx - 1)
  }, [currentIdx, flushAndGo])

  const handleSkip = useCallback(() => {
    if (currentIdx + 1 >= schema.length) navigate(`/recap/${id}`)
    else setCurrentIdx(i => i + 1)
  }, [currentIdx, schema.length, navigate, id])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowQuit(true)
      if ((e.metaKey || e.ctrlKey) && e.key === 'ArrowLeft') handlePrev()
      if ((e.metaKey || e.ctrlKey) && e.key === 'ArrowRight') handleNext()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [handlePrev, handleNext])

  if (loading || !project || schema.length === 0) {
    return <div className="flex items-center justify-center h-full text-gray-400">Chargement…</div>
  }

  const question = schema[currentIdx]
  const section = question?.section ?? ''
  const totalQ = schema.length

  return (
    <div className="flex flex-col h-screen bg-white">
      {/* Top bar */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
        <div className="flex-1">
          <p className="text-xs text-gray-400 uppercase tracking-wide">{section}</p>
          <p className="text-sm text-gray-500 mt-0.5">Question {currentIdx + 1} / {totalQ}</p>
        </div>
        <SaveIndicator state={saveState} onRetry={retry} />
        <button className="ml-4 btn-ghost p-2" onClick={() => setShowQuit(true)}>
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Progress */}
      <ProgressBar value={project.pct_complete} className="mx-0" />

      {/* Question */}
      <div className="flex-1 flex items-center justify-center px-6 overflow-auto">
        <div className="w-full max-w-2xl py-10">
          <h2 className="text-2xl font-semibold text-gray-900 mb-6">{question.question}</h2>
          {question.help && (
            <p className="text-sm text-gray-400 mb-4">{question.help}</p>
          )}
          <QuestionInput
            question={question}
            value={localValue}
            onChange={handleChange}
            onSubmit={handleNext}
          />
        </div>
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100">
        <button className="btn-secondary" onClick={handlePrev} disabled={currentIdx === 0}>
          <ChevronLeft className="w-4 h-4" /> Précédent
        </button>
        <button className="btn-ghost text-gray-400" onClick={handleSkip}>
          Sauter / N/A
        </button>
        <button className="btn-primary" onClick={handleNext}>
          {currentIdx + 1 === totalQ ? 'Terminer' : 'Suivant'} <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Quit modal */}
      {showQuit && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="card p-8 max-w-sm w-full mx-4">
            <h3 className="text-lg font-semibold mb-2">Quitter ce projet ?</h3>
            <p className="text-gray-500 mb-6">Votre progression est sauvegardée automatiquement.</p>
            <div className="flex gap-3">
              <button className="btn-primary flex-1" onClick={() => navigate('/')}>
                Continuer plus tard
              </button>
              <button className="btn-secondary flex-1" onClick={() => setShowQuit(false)}>
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
