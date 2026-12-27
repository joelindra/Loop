import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
const endpoint = 'http://100.115.251.71:20128/v1'
let credential
function key() {
  if (process.env.LOOP_API_KEY) return process.env.LOOP_API_KEY
  if (credential) return credential
  if (process.platform !== 'win32') throw Error('LOOP_API_KEY is missing')
  const shell = path.join(
    process.env.SystemRoot,
    'System32',
    'WindowsPowerShell',
    'v1.0',
    'powershell.exe',
  )
  credential = execFileSync(
    shell,
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `$ErrorActionPreference='Stop'; $s=Get-Content (Join-Path $env:LOCALAPPDATA 'LoopExchange/provider.dpapi') | ConvertTo-SecureString; [System.Net.NetworkCredential]::new('',$s).Password`,
    ],
    {
      encoding: 'utf8',
      env: {
        ...process.env,
        PSModulePath: path.join(path.dirname(shell), 'Modules'),
      },
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    },
  ).trim()
  if (!credential) throw Error('Missing model credential')
  return credential
}
export async function complete(body, signal) {
  const timeout = AbortSignal.timeout(100000)
  return fetch(endpoint + '/chat/completions', {
    method: 'POST',
    redirect: 'error',
    signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + key(),
    },
    body: JSON.stringify({
      model: 'LOOP',
      messages: body.messages,
      tools: body.tools?.length ? body.tools : undefined,
      stream: body.stream === true,
      temperature: 0.15,
      max_tokens: 1400,
    }),
  })
}
export async function proxy(req, res) {
  const cancel = new AbortController()
  res.once('close', () => cancel.abort())
  try {
    const chunks = []
    let size = 0
    for await (const chunk of req) {
      size += chunk.length
      if (size > 240000) {
        res.writeHead(413)
        res.end()
        return
      }
      chunks.push(chunk)
    }
    const input = JSON.parse(Buffer.concat(chunks))
    if (!Array.isArray(input.messages) || input.model !== 'LOOP') {
      res.writeHead(400)
      res.end('Expected LOOP chat input.')
      return
    }
    const response = await complete(input, cancel.signal)
    if (!response.ok) {
      await response.body?.cancel()
      res.writeHead(response.status, { 'Content-Type': 'text/plain' })
      res.end('LOOP provider returned HTTP ' + response.status)
      return
    }
    res.writeHead(200, {
      'Content-Type':
        response.headers.get('content-type') || 'application/json',
      'Cache-Control': 'no-store',
    })
    await pipeline(Readable.fromWeb(response.body), res)
  } catch {
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'text/plain' })
    res.end(
      'LOOP provider is unavailable. Check the connection and local credentials.',
    )
  }
}
