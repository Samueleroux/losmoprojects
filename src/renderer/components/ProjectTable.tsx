import type { Project } from '../lib/schema'
import { ProgressBar } from './ProgressBar'

interface Props {
  projects: Project[]
  onSelect: (project: Project) => void
  search: string
}

const STATUT_COLORS = {
  'à compléter': 'bg-gray-100 text-gray-600',
  'en cours': 'bg-amber-100 text-amber-700',
  'complété': 'bg-green-100 text-green-700'
}

export function ProjectTable({ projects, onSelect, search }: Props) {
  const filtered = projects.filter(p => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      p.fields.nom?.toLowerCase().includes(q) ||
      p.fields.client_direct?.toLowerCase().includes(q) ||
      p.fields.client_final?.toLowerCase().includes(q)
    )
  })

  if (filtered.length === 0) {
    return (
      <div className="text-center py-16 text-gray-400">
        {search ? `Aucun projet pour « ${search} »` : 'Aucun projet'}
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-left text-gray-500 text-xs uppercase tracking-wide">
            <th className="pb-2 pr-4 font-medium">Nom</th>
            <th className="pb-2 pr-4 font-medium">Client direct</th>
            <th className="pb-2 pr-4 font-medium">Client final</th>
            <th className="pb-2 pr-4 font-medium">Date</th>
            <th className="pb-2 pr-4 font-medium">Statut</th>
            <th className="pb-2 font-medium w-32">%</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map(p => (
            <tr
              key={p.id}
              onClick={() => onSelect(p)}
              className="border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors"
            >
              <td className="py-3 pr-4 font-medium text-gray-900">
                {p.fields.nom || <span className="text-gray-400 italic">Sans nom</span>}
              </td>
              <td className="py-3 pr-4 text-gray-600">{p.fields.client_direct || '—'}</td>
              <td className="py-3 pr-4 text-gray-600">{p.fields.client_final || '—'}</td>
              <td className="py-3 pr-4 text-gray-500">{p.fields.date_livraison || '—'}</td>
              <td className="py-3 pr-4">
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUT_COLORS[p.statut]}`}>
                  {p.statut}
                </span>
              </td>
              <td className="py-3">
                <div className="flex items-center gap-2">
                  <ProgressBar value={p.pct_complete} className="flex-1" />
                  <span className="text-xs text-gray-400 w-8 text-right">{p.pct_complete}%</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
