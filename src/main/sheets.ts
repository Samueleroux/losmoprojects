import { google } from 'googleapis'
import { getAuthClient } from './auth'
import { store } from './store'
import { FIELD_KEYS, calcPctComplete, getStatut, emptyProject } from './types'
import type { Project, FieldKey } from './types'

const SHEET_PROJECTS = 'Projets'
const SHEET_SCHEMA = 'Schema'
const SHEET_VOCAB = 'Vocabulaires'

const HEADERS_PROJECTS = ['id', 'statut', 'pct_complete', 'derniere_modif', ...FIELD_KEYS]

function extractSheetId(urlOrId: string): string {
  const m = urlOrId.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/)
  return m ? m[1] : urlOrId
}

async function getSheets() {
  const auth = await getAuthClient()
  return google.sheets({ version: 'v4', auth })
}

function rowToProject(row: string[]): Project {
  const fields = {} as Record<FieldKey, string>
  FIELD_KEYS.forEach((k, i) => { fields[k] = row[4 + i] ?? '' })
  return {
    id: row[0] ?? '',
    statut: (row[1] as Project['statut']) ?? 'à compléter',
    pct_complete: parseInt(row[2] ?? '0', 10) || 0,
    derniere_modif: row[3] ?? '',
    fields
  }
}

function projectToRow(p: Project): string[] {
  return [p.id, p.statut, String(p.pct_complete), p.derniere_modif, ...FIELD_KEYS.map(k => p.fields[k] ?? '')]
}

export async function initSheet(sheetId: string): Promise<{ ok: boolean; created: string[] }> {
  const id = extractSheetId(sheetId)
  const sheets = await getSheets()

  const meta = await sheets.spreadsheets.get({ spreadsheetId: id })
  const existingSheets = (meta.data.sheets ?? []).map(s => s.properties?.title ?? '')
  const created: string[] = []
  const requests: object[] = []

  if (!existingSheets.includes(SHEET_PROJECTS)) {
    requests.push({ addSheet: { properties: { title: SHEET_PROJECTS } } })
    created.push(SHEET_PROJECTS)
  }
  if (!existingSheets.includes(SHEET_SCHEMA)) {
    requests.push({ addSheet: { properties: { title: SHEET_SCHEMA } } })
    created.push(SHEET_SCHEMA)
  }
  if (!existingSheets.includes(SHEET_VOCAB)) {
    requests.push({ addSheet: { properties: { title: SHEET_VOCAB } } })
    created.push(SHEET_VOCAB)
  }

  if (requests.length > 0) {
    await sheets.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests } })
  }

  // Write headers to Projets if sheet was just created or row 1 is empty
  const headersRes = await sheets.spreadsheets.values.get({
    spreadsheetId: id,
    range: `${SHEET_PROJECTS}!A1:1`
  })
  if (!headersRes.data.values || headersRes.data.values.length === 0) {
    await sheets.spreadsheets.values.update({
      spreadsheetId: id,
      range: `${SHEET_PROJECTS}!A1`,
      valueInputOption: 'RAW',
      requestBody: { values: [HEADERS_PROJECTS] }
    })
    // Freeze row 1
    const sheetMeta = await sheets.spreadsheets.get({ spreadsheetId: id })
    const projSheet = sheetMeta.data.sheets?.find(s => s.properties?.title === SHEET_PROJECTS)
    if (projSheet?.properties?.sheetId !== undefined) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId: id,
        requestBody: {
          requests: [{
            updateSheetProperties: {
              properties: { sheetId: projSheet.properties.sheetId, gridProperties: { frozenRowCount: 1 } },
              fields: 'gridProperties.frozenRowCount'
            }
          }]
        }
      })
    }
  }

  // Write Schema sheet
  if (created.includes(SHEET_SCHEMA) || !existingSheets.includes(SHEET_SCHEMA)) {
    await sheets.spreadsheets.values.update({
      spreadsheetId: id,
      range: `${SHEET_SCHEMA}!A1`,
      valueInputOption: 'RAW',
      requestBody: { values: [['key', 'section', 'label', 'question', 'help', 'type', 'options', 'required']] }
    })
  }

  // Write Vocabulaires sheet
  if (created.includes(SHEET_VOCAB) || !existingSheets.includes(SHEET_VOCAB)) {
    await sheets.spreadsheets.values.update({
      spreadsheetId: id,
      range: `${SHEET_VOCAB}!A1`,
      valueInputOption: 'RAW',
      requestBody: { values: [['liste', 'valeurs']] }
    })
  }

  return { ok: true, created }
}

async function getAllRows(sheetId: string): Promise<{ rows: string[][]; rowIndex: Map<string, number> }> {
  const id = extractSheetId(sheetId)
  const sheets = await getSheets()
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: id,
    range: `${SHEET_PROJECTS}!A2:AH`
  })
  const rows = (res.data.values as string[][] | null | undefined) ?? []
  const rowIndex = new Map<string, number>()
  rows.forEach((r, i) => { if (r[0]) rowIndex.set(r[0], i) })
  return { rows, rowIndex }
}

export async function readAllProjects(sheetId: string): Promise<Project[]> {
  const { rows } = await getAllRows(sheetId)
  const projects = rows.filter(r => r[0]).map(rowToProject)
  store.set('cache.projects', projects)
  return projects
}

export async function readProject(sheetId: string, id: string): Promise<Project | null> {
  const { rows, rowIndex } = await getAllRows(sheetId)
  const idx = rowIndex.get(id)
  if (idx === undefined) return null
  return rowToProject(rows[idx])
}

export async function upsertProject(sheetId: string, project: Project): Promise<void> {
  const sid = extractSheetId(sheetId)
  const sheets = await getSheets()
  const { rows, rowIndex } = await getAllRows(sheetId)
  const row = projectToRow(project)

  if (rowIndex.has(project.id)) {
    const lineNum = rowIndex.get(project.id)! + 2
    await sheets.spreadsheets.values.update({
      spreadsheetId: sid,
      range: `${SHEET_PROJECTS}!A${lineNum}`,
      valueInputOption: 'RAW',
      requestBody: { values: [row] }
    })
  } else {
    void rows
    await sheets.spreadsheets.values.append({
      spreadsheetId: sid,
      range: `${SHEET_PROJECTS}!A2`,
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: [row] }
    })
  }
}

export async function updateField(
  sheetId: string,
  id: string,
  key: FieldKey,
  value: string
): Promise<Project> {
  const sid = extractSheetId(sheetId)
  const sheets = await getSheets()
  const { rows, rowIndex } = await getAllRows(sheetId)
  const idx = rowIndex.get(id)
  if (idx === undefined) throw new Error(`Project ${id} not found`)

  const project = rowToProject(rows[idx])
  project.fields[key] = value
  project.pct_complete = calcPctComplete(project.fields)
  project.statut = getStatut(project.pct_complete)
  project.derniere_modif = new Date().toISOString()

  const lineNum = idx + 2
  const fieldColIdx = HEADERS_PROJECTS.indexOf(key)
  const fieldColLetter = colLetter(fieldColIdx)

  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId: sid,
    requestBody: {
      valueInputOption: 'RAW',
      data: [
        { range: `${SHEET_PROJECTS}!${fieldColLetter}${lineNum}`, values: [[value]] },
        { range: `${SHEET_PROJECTS}!C${lineNum}`, values: [[String(project.pct_complete)]] },
        { range: `${SHEET_PROJECTS}!B${lineNum}`, values: [[project.statut]] },
        { range: `${SHEET_PROJECTS}!D${lineNum}`, values: [[project.derniere_modif]] }
      ]
    }
  })

  return project
}

export async function bulkUpsert(
  sheetId: string,
  projects: Project[]
): Promise<{ created: number; updated: number }> {
  const sid = extractSheetId(sheetId)
  const sheets = await getSheets()
  const { rows, rowIndex } = await getAllRows(sheetId)

  let created = 0
  let updated = 0
  const updateData: { range: string; values: string[][] }[] = []
  const newRows: string[][] = []

  for (const p of projects) {
    const row = projectToRow(p)
    if (rowIndex.has(p.id)) {
      const lineNum = rowIndex.get(p.id)! + 2
      updateData.push({ range: `${SHEET_PROJECTS}!A${lineNum}`, values: [row] })
      updated++
    } else {
      newRows.push(row)
      created++
    }
  }

  if (updateData.length > 0) {
    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId: sid,
      requestBody: { valueInputOption: 'RAW', data: updateData }
    })
  }

  if (newRows.length > 0) {
    void rows
    await sheets.spreadsheets.values.append({
      spreadsheetId: sid,
      range: `${SHEET_PROJECTS}!A2`,
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: newRows }
    })
  }

  return { created, updated }
}

export async function getLastModified(sheetId: string, id: string): Promise<string | null> {
  const { rows, rowIndex } = await getAllRows(sheetId)
  const idx = rowIndex.get(id)
  if (idx === undefined) return null
  return rows[idx][3] ?? null
}

function colLetter(idx: number): string {
  let col = ''
  let n = idx + 1
  while (n > 0) {
    const rem = (n - 1) % 26
    col = String.fromCharCode(65 + rem) + col
    n = Math.floor((n - 1) / 26)
  }
  return col
}

export { extractSheetId }
