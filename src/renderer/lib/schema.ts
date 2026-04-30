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
