import Store from 'electron-store'
import type { Project } from './types'

interface StoreSchema {
  'google.tokens': {
    access_token: string
    refresh_token: string
    expiry_date: number
    token_type: string
  } | null
  'settings.sheetUrl': string | null
  'cache.projects': Project[]
  'pending.writes': Array<{ id: string; key: string; value: string; timestamp: number }>
}

export const store = new Store<StoreSchema>({
  defaults: {
    'google.tokens': null,
    'settings.sheetUrl': null,
    'cache.projects': [],
    'pending.writes': []
  }
})
