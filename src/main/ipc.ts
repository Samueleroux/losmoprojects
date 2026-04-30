import { ipcMain, shell } from 'electron'
import * as fs from 'fs'
import * as path from 'path'
import { app } from 'electron'
import { login, logout, isConnected } from './auth'
import {
  initSheet, readAllProjects, readProject,
  updateField, upsertProject, bulkUpsert, extractSheetId
} from './sheets'
import { store } from './store'
import { parseFile, suggestMapping } from './importer'
import {
  calcPctComplete, getStatut, emptyProject, FIELD_KEYS
} from './types'
import type { FieldKey, Project } from './types'

function getSheetId(): string {
  const url = store.get('settings.sheetUrl')
  if (!url) throw new Error('Sheet URL non configurée')
  return url
}

function getFixturesPath(): string {
  // In dev, app.getAppPath() is the project root
  const devPath = path.join(app.getAppPath(), 'resources/fixtures')
  if (fs.existsSync(devPath)) return devPath
  // In production
  return path.join(process.resourcesPath, 'resources/fixtures')
}

export function registerIpcHandlers(): void {
  // Auth
  ipcMain.handle('auth:login', async () => { await login() })
  ipcMain.handle('auth:logout', async () => { await logout() })
  ipcMain.handle('auth:isConnected', async () => isConnected())

  // Settings
  ipcMain.handle('settings:getSheetUrl', () => store.get('settings.sheetUrl') ?? null)
  ipcMain.handle('settings:setSheetUrl', (_e, url: string) => {
    store.set('settings.sheetUrl', url)
  })

  // Sheets
  ipcMain.handle('sheets:init', async () => {
    const id = getSheetId()
    return initSheet(id)
  })

  ipcMain.handle('sheets:listProjects', async () => {
    try {
      const id = getSheetId()
      return readAllProjects(id)
    } catch {
      return store.get('cache.projects') ?? []
    }
  })

  ipcMain.handle('sheets:getProject', async (_e, id: string) => {
    const sheetId = getSheetId()
    return readProject(sheetId, id)
  })

  ipcMain.handle('sheets:saveField', async (_e, id: string, key: FieldKey, value: string) => {
    const sheetId = getSheetId()
    return updateField(sheetId, id, key, value)
  })

  ipcMain.handle('sheets:createProject', async (_e, initialFields?: Partial<Project['fields']>) => {
    const sheetId = getSheetId()
    const existing = await readAllProjects(sheetId)
    const maxNum = existing.reduce((max, p) => {
      const n = parseInt(p.id.replace('P', ''), 10)
      return isNaN(n) ? max : Math.max(max, n)
    }, 0)
    const newId = `P${String(maxNum + 1).padStart(3, '0')}`
    const project = emptyProject(newId)
    if (initialFields) {
      for (const k of FIELD_KEYS) {
        if (initialFields[k]) project.fields[k] = initialFields[k]!
      }
      project.pct_complete = calcPctComplete(project.fields)
      project.statut = getStatut(project.pct_complete)
    }
    project.derniere_modif = new Date().toISOString()
    await upsertProject(sheetId, project)
    return project
  })

  ipcMain.handle('sheets:bulkImport', async (_e, projects: Project[]) => {
    const sheetId = getSheetId()
    return bulkUpsert(sheetId, projects)
  })

  // Schema
  ipcMain.handle('schema:get', () => {
    const p = path.join(getFixturesPath(), 'schema.json')
    return JSON.parse(fs.readFileSync(p, 'utf-8'))
  })

  // Fixtures
  ipcMain.handle('fixtures:getLosmoProjects', () => {
    const p = path.join(getFixturesPath(), 'losmo-projects.json')
    return JSON.parse(fs.readFileSync(p, 'utf-8'))
  })

  // Importer
  ipcMain.handle('importer:parseFile', async (_e, filePath: string) => {
    return parseFile(filePath)
  })

  ipcMain.handle('importer:suggestMapping', (_e, headers: string[]) => {
    return suggestMapping(headers)
  })

  // Shell
  ipcMain.handle('shell:openSheetInBrowser', async () => {
    const url = store.get('settings.sheetUrl')
    if (url) {
      const m = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/)
      const id = m ? m[1] : extractSheetId(url)
      await shell.openExternal(`https://docs.google.com/spreadsheets/d/${id}`)
    }
  })
}
