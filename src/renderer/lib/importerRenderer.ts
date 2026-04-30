import type { FieldKey, Project } from './schema'

const FIELD_KEYS: FieldKey[] = [
  'nom', 'date_livraison', 'client_direct', 'client_final',
  'lieu', 'nature', 'duree_exploitation', 'secteur',
  'contraintes', 'comment_choisi',
  'idee_centrale', 'presentation',
  'perimetre_losmo', 'equipe_roles', 'partenaires',
  'tech_logicielles', 'materiel',
  'frequentation', 'engagement',
  'nda', 'credits', 'liens', 'notes'
]

const SCORED_KEYS = FIELD_KEYS.filter(k => k !== 'notes')

function calcPct(fields: Record<FieldKey, string>): number {
  const filled = SCORED_KEYS.filter(k => fields[k]?.trim()).length
  return Math.round((filled / SCORED_KEYS.length) * 100)
}

function getStatut(pct: number): Project['statut'] {
  if (pct === 0) return 'à compléter'
  if (pct === 100) return 'complété'
  return 'en cours'
}

function normalizeNda(v: string): string {
  const l = v.toLowerCase().trim()
  if (['oui', 'yes', 'true', '1'].includes(l)) return 'oui'
  if (['non', 'no', 'false', '0'].includes(l)) return 'non'
  return v
}

function normalizeDate(v: string): string {
  if (!v) return v
  let m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (m) return `${m[3]}/${m[2]}/${m[1]}`
  m = v.match(/^(\d{2})-(\d{2})-(\d{4})$/)
  if (m) return `${m[1]}/${m[2]}/${m[3]}`
  return v
}

export function applyMappingToRowsRenderer(
  rows: Record<string, string>[],
  mapping: Record<string, FieldKey | null>,
  existingProjects: Project[],
  overwrite: boolean,
  nextId: number
): { toCreate: Project[]; toUpdate: Project[]; preview: string[] } {
  const toCreate: Project[] = []
  const toUpdate: Project[] = []
  const preview: string[] = []

  for (const row of rows) {
    const fields = {} as Record<FieldKey, string>
    for (const fk of FIELD_KEYS) fields[fk] = ''

    for (const [header, targetKey] of Object.entries(mapping)) {
      if (!targetKey) continue
      let val = row[header] ?? ''
      if (targetKey === 'nda') val = normalizeNda(val)
      if (targetKey === 'date_livraison') val = normalizeDate(val)
      fields[targetKey] = val
    }

    const nom = fields.nom?.toLowerCase().trim()
    const date = fields.date_livraison?.trim()

    const existing = existingProjects.find(p =>
      p.fields.nom?.toLowerCase().trim() === nom && p.fields.date_livraison?.trim() === date
    )

    if (existing) {
      const updated = { ...existing, fields: { ...existing.fields } }
      for (const fk of FIELD_KEYS) {
        if (overwrite) {
          if (fields[fk]) updated.fields[fk] = fields[fk]
        } else {
          if (!updated.fields[fk] && fields[fk]) updated.fields[fk] = fields[fk]
        }
      }
      updated.pct_complete = calcPct(updated.fields)
      updated.statut = getStatut(updated.pct_complete)
      updated.derniere_modif = new Date().toISOString()
      toUpdate.push(updated)
      preview.push(`mise à jour ${existing.id} (${existing.fields.nom})`)
    } else {
      const id = `P${String(nextId++).padStart(3, '0')}`
      const pct = calcPct(fields)
      toCreate.push({
        id,
        statut: getStatut(pct),
        pct_complete: pct,
        derniere_modif: new Date().toISOString(),
        fields
      })
      preview.push(`création ${id} (${fields.nom || '(sans nom)'})`)
    }
  }

  return { toCreate, toUpdate, preview }
}
