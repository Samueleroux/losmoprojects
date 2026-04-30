import * as fs from 'fs'
import Papa from 'papaparse'
import type { FieldKey, Project } from './types'
import { FIELD_KEYS, calcPctComplete, getStatut } from './types'

export async function parseFile(
  filePath: string
): Promise<{ headers: string[]; rows: Record<string, string>[] }> {
  const ext = filePath.split('.').pop()?.toLowerCase()
  const content = fs.readFileSync(filePath, 'utf-8')

  if (ext === 'json') {
    const data = JSON.parse(content)
    const arr: Record<string, string>[] = Array.isArray(data) ? data : [data]
    if (arr.length === 0) return { headers: [], rows: [] }
    const headers = Object.keys(arr[0])
    return { headers, rows: arr }
  }

  // CSV
  const result = Papa.parse<Record<string, string>>(content, {
    header: true,
    skipEmptyLines: true,
    transformHeader: h => h.trim()
  })
  const headers = result.meta.fields ?? []
  return { headers, rows: result.data }
}

const HEADER_MAP: Record<string, FieldKey> = {
  name: 'nom', nom: 'nom', 'nom du projet': 'nom', project: 'nom',
  date: 'date_livraison', 'date de livraison': 'date_livraison',
  agency: 'client_direct', agence: 'client_direct', 'client direct': 'client_direct',
  client: 'client_final', marque: 'client_final', 'client final': 'client_final',
  tech: 'tech_logicielles', technologies: 'tech_logicielles', stack: 'tech_logicielles',
  materiel: 'materiel', hardware: 'materiel', 'matériel': 'materiel',
  lien: 'liens', liens: 'liens', links: 'liens', url: 'liens',
  note: 'notes', notes: 'notes',
  nda: 'nda',
  presentation: 'presentation', 'présentation': 'presentation'
}

export function suggestMapping(headers: string[]): Record<string, FieldKey | null> {
  const result: Record<string, FieldKey | null> = {}
  for (const h of headers) {
    const lower = h.toLowerCase().trim()
    result[h] = HEADER_MAP[lower] ?? (FIELD_KEYS.includes(lower as FieldKey) ? (lower as FieldKey) : null)
  }
  return result
}

export function normalizeNda(v: string): string {
  const l = v.toLowerCase().trim()
  if (['oui', 'yes', 'true', '1'].includes(l)) return 'oui'
  if (['non', 'no', 'false', '0'].includes(l)) return 'non'
  return v
}

export function normalizeDate(v: string): string {
  if (!v) return v
  // AAAA-MM-JJ → JJ/MM/AAAA
  let m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (m) return `${m[3]}/${m[2]}/${m[1]}`
  // JJ-MM-AAAA → JJ/MM/AAAA
  m = v.match(/^(\d{2})-(\d{2})-(\d{4})$/)
  if (m) return `${m[1]}/${m[2]}/${m[3]}`
  return v
}

export function applyMappingToRows(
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
      if (overwrite) {
        for (const fk of FIELD_KEYS) {
          if (fields[fk]) updated.fields[fk] = fields[fk]
        }
      } else {
        for (const fk of FIELD_KEYS) {
          if (!updated.fields[fk] && fields[fk]) updated.fields[fk] = fields[fk]
        }
      }
      updated.pct_complete = calcPctComplete(updated.fields)
      updated.statut = getStatut(updated.pct_complete)
      updated.derniere_modif = new Date().toISOString()
      toUpdate.push(updated)
      preview.push(`mise à jour ${existing.id} (${existing.fields.nom})`)
    } else {
      const id = `P${String(nextId++).padStart(3, '0')}`
      const pct = calcPctComplete(fields)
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
