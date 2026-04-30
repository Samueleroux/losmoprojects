import type { FieldKey, Project, SchemaQuestion } from './schema'

declare global {
  interface Window {
    api: {
      auth: {
        login(): Promise<void>
        logout(): Promise<void>
        isConnected(): Promise<boolean>
      }
      settings: {
        getSheetUrl(): Promise<string | null>
        setSheetUrl(url: string): Promise<void>
      }
      sheets: {
        init(): Promise<{ ok: boolean; created: string[] }>
        listProjects(): Promise<Project[]>
        getProject(id: string): Promise<Project | null>
        saveField(id: string, key: FieldKey, value: string): Promise<Project>
        createProject(initialFields?: Partial<Project['fields']>): Promise<Project>
        bulkImport(projects: Project[]): Promise<{ created: number; updated: number }>
      }
      schema: {
        get(): Promise<SchemaQuestion[]>
      }
      fixtures: {
        getLosmoProjects(): Promise<Project[]>
      }
      importer: {
        parseFile(filePath: string): Promise<{ headers: string[]; rows: Record<string, string>[] }>
        suggestMapping(headers: string[]): Promise<Record<string, FieldKey | null>>
      }
      shell: {
        openSheetInBrowser(): Promise<void>
      }
    }
  }
}

export const api = window.api
