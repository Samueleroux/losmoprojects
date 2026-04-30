import { contextBridge, ipcRenderer } from 'electron'
import type { FieldKey, Project, SchemaQuestion } from '../main/types'

const api = {
  auth: {
    login: (): Promise<void> => ipcRenderer.invoke('auth:login'),
    logout: (): Promise<void> => ipcRenderer.invoke('auth:logout'),
    isConnected: (): Promise<boolean> => ipcRenderer.invoke('auth:isConnected')
  },
  settings: {
    getSheetUrl: (): Promise<string | null> => ipcRenderer.invoke('settings:getSheetUrl'),
    setSheetUrl: (url: string): Promise<void> => ipcRenderer.invoke('settings:setSheetUrl', url)
  },
  sheets: {
    init: (): Promise<{ ok: boolean; created: string[] }> => ipcRenderer.invoke('sheets:init'),
    listProjects: (): Promise<Project[]> => ipcRenderer.invoke('sheets:listProjects'),
    getProject: (id: string): Promise<Project | null> => ipcRenderer.invoke('sheets:getProject', id),
    saveField: (id: string, key: FieldKey, value: string): Promise<Project> =>
      ipcRenderer.invoke('sheets:saveField', id, key, value),
    createProject: (initialFields?: Partial<Project['fields']>): Promise<Project> =>
      ipcRenderer.invoke('sheets:createProject', initialFields),
    bulkImport: (projects: Project[]): Promise<{ created: number; updated: number }> =>
      ipcRenderer.invoke('sheets:bulkImport', projects)
  },
  schema: {
    get: (): Promise<SchemaQuestion[]> => ipcRenderer.invoke('schema:get')
  },
  fixtures: {
    getLosmoProjects: (): Promise<Project[]> => ipcRenderer.invoke('fixtures:getLosmoProjects')
  },
  importer: {
    parseFile: (filePath: string): Promise<{ headers: string[]; rows: Record<string, string>[] }> =>
      ipcRenderer.invoke('importer:parseFile', filePath),
    suggestMapping: (headers: string[]): Promise<Record<string, FieldKey | null>> =>
      ipcRenderer.invoke('importer:suggestMapping', headers)
  },
  shell: {
    openSheetInBrowser: (): Promise<void> => ipcRenderer.invoke('shell:openSheetInBrowser')
  }
}

contextBridge.exposeInMainWorld('api', api)

export type Api = typeof api
