import { shell } from 'electron'
import { OAuth2Client } from 'google-auth-library'
import * as http from 'http'
import * as net from 'net'
import * as fs from 'fs'
import * as path from 'path'
import { app } from 'electron'
import { store } from './store'

let oauth2Client: OAuth2Client | null = null

function loadCredentials(): { client_id: string; client_secret: string } {
  const credPath = path.join(app.getAppPath(), '../../oauth-credentials.json')
  const fallback = path.join(process.cwd(), 'oauth-credentials.json')
  const target = fs.existsSync(credPath) ? credPath : fallback
  if (!fs.existsSync(target)) {
    throw new Error('oauth-credentials.json introuvable. Placez-le à la racine du projet.')
  }
  const raw = JSON.parse(fs.readFileSync(target, 'utf-8'))
  const creds = raw.installed || raw.web || raw
  return { client_id: creds.client_id, client_secret: creds.client_secret }
}

function getClient(): OAuth2Client {
  if (!oauth2Client) {
    const { client_id, client_secret } = loadCredentials()
    oauth2Client = new OAuth2Client(client_id, client_secret)
    const tokens = store.get('google.tokens')
    if (tokens) oauth2Client.setCredentials(tokens)
  }
  return oauth2Client
}

async function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as net.AddressInfo
      server.close(() => resolve(addr.port))
    })
    server.on('error', reject)
  })
}

export async function login(): Promise<void> {
  const client = getClient()
  const port = await findFreePort()
  const redirectUri = `http://127.0.0.1:${port}`

  const authUrl = client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: ['https://www.googleapis.com/auth/spreadsheets'],
    redirect_uri: redirectUri
  })

  const code = await new Promise<string>((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url!, `http://127.0.0.1:${port}`)
      const code = url.searchParams.get('code')
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end('<html><body><h2>Connexion réussie ! Vous pouvez fermer cet onglet.</h2></body></html>')
      server.close()
      if (code) resolve(code)
      else reject(new Error('No code in callback'))
    })
    server.listen(port, '127.0.0.1', () => {
      shell.openExternal(authUrl)
    })
    server.on('error', reject)
  })

  const { tokens } = await client.getToken({ code, redirect_uri: redirectUri })
  client.setCredentials(tokens)
  store.set('google.tokens', tokens as any)
}

export async function logout(): Promise<void> {
  store.set('google.tokens', null)
  oauth2Client = null
}

export async function isConnected(): Promise<boolean> {
  const tokens = store.get('google.tokens')
  return tokens !== null && tokens !== undefined
}

export async function getAuthClient(): Promise<OAuth2Client> {
  const client = getClient()
  const tokens = client.credentials
  if (!tokens.access_token) throw new Error('Non connecté')

  if (tokens.expiry_date && tokens.expiry_date < Date.now() + 60000) {
    const { credentials } = await client.refreshAccessToken()
    client.setCredentials(credentials)
    store.set('google.tokens', credentials as any)
  }
  return client
}
