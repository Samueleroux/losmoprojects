export type FieldKey =
  | 'nom' | 'date_livraison' | 'client_direct' | 'client_final'
  | 'lieu' | 'nature' | 'duree_exploitation' | 'secteur'
  | 'contraintes' | 'comment_choisi'
  | 'idee_centrale' | 'presentation'
  | 'perimetre_losmo' | 'equipe_roles' | 'partenaires'
  | 'tech_logicielles' | 'materiel'
  | 'frequentation' | 'engagement'
  | 'nda' | 'credits' | 'liens' | 'notes'

export type ProjectStatut = 'à compléter' | 'en cours' | 'complété'

export interface Project {
  id: string
  statut: ProjectStatut
  pct_complete: number
  derniere_modif: string
  fields: Record<FieldKey, string>
}

export type QuestionType = 'text' | 'textarea' | 'date' | 'select' | 'multi_select' | 'switch' | 'url_list'

export interface SchemaQuestion {
  key: FieldKey
  section: string
  label: string
  question: string
  help?: string
  type: QuestionType
  options?: string[]
  required: boolean
}

export const FIELD_KEYS: FieldKey[] = [
  'nom', 'date_livraison', 'client_direct', 'client_final',
  'lieu', 'nature', 'duree_exploitation', 'secteur',
  'contraintes', 'comment_choisi',
  'idee_centrale', 'presentation',
  'perimetre_losmo', 'equipe_roles', 'partenaires',
  'tech_logicielles', 'materiel',
  'frequentation', 'engagement',
  'nda', 'credits', 'liens', 'notes'
]

// Fields excluded from completion percentage (optional/bonus fields)
const OPTIONAL_KEYS: FieldKey[] = ['notes']
const SCORED_KEYS = FIELD_KEYS.filter(k => !OPTIONAL_KEYS.includes(k))

export function calcPctComplete(fields: Record<FieldKey, string>): number {
  const filled = SCORED_KEYS.filter(k => fields[k] && fields[k].trim() !== '').length
  return Math.round((filled / SCORED_KEYS.length) * 100)
}

export function getStatut(pct: number): ProjectStatut {
  if (pct === 0) return 'à compléter'
  if (pct === 100) return 'complété'
  return 'en cours'
}

export function emptyProject(id: string): Project {
  const fields = {} as Record<FieldKey, string>
  for (const k of FIELD_KEYS) fields[k] = ''
  return { id, statut: 'à compléter', pct_complete: 0, derniere_modif: '', fields }
}
