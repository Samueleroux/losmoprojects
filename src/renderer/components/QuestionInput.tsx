import { useEffect, useRef } from 'react'
import type { SchemaQuestion } from '../lib/schema'
import { validateUrlList } from '../lib/validators'

interface Props {
  question: SchemaQuestion
  value: string
  onChange: (value: string) => void
  onSubmit?: () => void
}

export function QuestionInput({ question, value, onChange, onSubmit }: Props) {
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)

  useEffect(() => {
    setTimeout(() => {
      if (inputRef.current) inputRef.current.focus()
    }, 50)
  }, [question.key])

  const handleKey = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      onSubmit?.()
    }
  }

  switch (question.type) {
    case 'text':
      return (
        <input
          ref={inputRef as React.RefObject<HTMLInputElement>}
          type="text"
          className="input text-lg"
          value={value}
          onChange={e => onChange(e.target.value)}
          onKeyDown={handleKey}
          placeholder="Votre réponse…"
        />
      )

    case 'textarea':
      return (
        <textarea
          ref={inputRef as React.RefObject<HTMLTextAreaElement>}
          className="input text-base resize-y"
          rows={6}
          value={value}
          onChange={e => onChange(e.target.value)}
          onKeyDown={handleKey}
          placeholder="Votre réponse…"
        />
      )

    case 'date':
      return (
        <div className="flex flex-col gap-2">
          <input
            ref={inputRef as React.RefObject<HTMLInputElement>}
            type="text"
            className="input text-lg"
            value={value}
            onChange={e => onChange(e.target.value)}
            onKeyDown={handleKey}
            placeholder="JJ/MM/AAAA"
            pattern="\d{2}/\d{2}/\d{4}"
          />
          <input
            type="date"
            className="input text-sm text-gray-500"
            onChange={e => {
              if (e.target.value) {
                const [y, m, d] = e.target.value.split('-')
                onChange(`${d}/${m}/${y}`)
              }
            }}
          />
        </div>
      )

    case 'select': {
      const opts = question.options ?? []
      if (opts.length <= 6) {
        return (
          <div className="flex flex-col gap-2">
            {opts.map(opt => (
              <label
                key={opt}
                className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                  value === opt
                    ? 'border-black bg-black text-white'
                    : 'border-gray-200 hover:border-gray-400 bg-white'
                }`}
              >
                <input
                  type="radio"
                  name={question.key}
                  value={opt}
                  checked={value === opt}
                  onChange={() => onChange(opt)}
                  className="sr-only"
                />
                {opt}
              </label>
            ))}
          </div>
        )
      }
      return (
        <select
          className="input text-base"
          value={value}
          onChange={e => onChange(e.target.value)}
        >
          <option value="">— choisir —</option>
          {opts.map(opt => <option key={opt} value={opt}>{opt}</option>)}
        </select>
      )
    }

    case 'multi_select': {
      const selected = value ? value.split(', ').filter(Boolean) : []
      const opts = question.options ?? []
      const toggle = (opt: string) => {
        const next = selected.includes(opt)
          ? selected.filter(s => s !== opt)
          : [...selected, opt]
        onChange(next.join(', '))
      }
      return (
        <div className="flex flex-wrap gap-2">
          {opts.map(opt => (
            <button
              key={opt}
              type="button"
              onClick={() => toggle(opt)}
              className={`px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors ${
                selected.includes(opt)
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-gray-700 border-gray-300 hover:border-gray-500'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      )
    }

    case 'switch':
      return (
        <div className="flex gap-4">
          {['oui', 'non'].map(opt => (
            <button
              key={opt}
              type="button"
              onClick={() => onChange(opt)}
              className={`px-6 py-3 rounded-lg border text-base font-medium transition-colors ${
                value === opt
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-gray-700 border-gray-300 hover:border-gray-500'
              }`}
            >
              {opt === 'oui' ? 'Oui' : 'Non'}
            </button>
          ))}
        </div>
      )

    case 'url_list': {
      const { invalid } = validateUrlList(value)
      return (
        <div className="flex flex-col gap-1">
          <textarea
            ref={inputRef as React.RefObject<HTMLTextAreaElement>}
            className="input text-base resize-y font-mono text-sm"
            rows={4}
            value={value}
            onChange={e => onChange(e.target.value)}
            onKeyDown={handleKey}
            placeholder="https://exemple.com&#10;https://autre.com"
          />
          {invalid.length > 0 && (
            <p className="text-xs text-amber-600">
              {invalid.length} URL{invalid.length > 1 ? 's' : ''} invalide{invalid.length > 1 ? 's' : ''} : {invalid.join(', ')}
            </p>
          )}
        </div>
      )
    }

    default:
      return (
        <input
          type="text"
          className="input text-lg"
          value={value}
          onChange={e => onChange(e.target.value)}
          onKeyDown={handleKey}
        />
      )
  }
}
