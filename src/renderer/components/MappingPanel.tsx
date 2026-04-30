import type { FieldKey, SchemaQuestion } from '../lib/schema'

interface Props {
  headers: string[]
  mapping: Record<string, FieldKey | null>
  schema: SchemaQuestion[]
  onChange: (mapping: Record<string, FieldKey | null>) => void
}

export function MappingPanel({ headers, mapping, schema, onChange }: Props) {
  const fieldOptions: { value: FieldKey; label: string }[] = schema.map(q => ({
    value: q.key,
    label: `${q.key} — ${q.label}`
  }))

  const setMapping = (header: string, value: FieldKey | null) => {
    onChange({ ...mapping, [header]: value })
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-gray-500">
        Associez chaque colonne du fichier à un champ Losmo Logger.
      </p>
      {headers.map(h => (
        <div key={h} className="flex items-center gap-3">
          <span className="w-48 text-sm font-mono text-gray-700 truncate" title={h}>{h}</span>
          <span className="text-gray-400">→</span>
          <select
            className="input flex-1"
            value={mapping[h] ?? ''}
            onChange={e => setMapping(h, (e.target.value as FieldKey) || null)}
          >
            <option value="">(ignorer)</option>
            {fieldOptions.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          {mapping[h] && (
            <span className="text-xs text-green-600 font-medium">auto</span>
          )}
        </div>
      ))}
    </div>
  )
}
