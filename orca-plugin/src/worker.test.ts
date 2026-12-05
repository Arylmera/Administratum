// The worker's wiring, run by `orca plugin test orca-plugin` (needs Orca, so local only; bridge.test.mjs covers the
// logic in CI). A throwaway settings.json points the real worker at a throwaway listener; Orca's mock host checks
// every host call against the manifest's capabilities.
import { mountWorker, test } from 'orca/testing'
import assert from 'node:assert/strict'
import { createServer, type IncomingMessage } from 'node:http'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as worker from './worker.ts'

const SECRET = 'c'.repeat(32)
const LOCAL = 'identity:wt2:local:00000000-0000-4000-8000-000000000002'

const until = async (cond: () => boolean, ms = 5000) => {
  const end = Date.now() + ms
  while (!cond()) {
    if (Date.now() > end) throw new Error('timed out')
    await new Promise((r) => setTimeout(r, 20))
  }
}

test('events reach the listener; the status bar says connected', async () => {
  const seen: { path: string; secret: string | undefined; body: string }[] = []
  let command: string | null = null
  const server = createServer((req: IncomingMessage, res) => {
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', () => {
      seen.push({ path: req.url ?? '', secret: req.headers['x-adm-bridge'] as string | undefined, body })
      if (req.url === '/orca/hello') return res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"protocol":1,"accepted":true}')
      if (req.url === '/orca/events' || req.url === '/orca/result') return res.writeHead(204).end()
      if (command) {
        const c = command
        command = null
        return res.writeHead(200, { 'Content-Type': 'application/json' }).end(c)
      }
      setTimeout(() => res.writeHead(204).end(), 200) // /orca/next: a short hold
    })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const port = (server.address() as { port: number }).port

  const dir = mkdtempSync(join(tmpdir(), 'adm-plugin-'))
  mkdirSync(join(dir, 'com.arylmera.administratum'))
  writeFileSync(join(dir, 'com.arylmera.administratum', 'settings.json'), JSON.stringify({ 'bridge.port': port, 'bridge.secret': SECRET }))
  const saved = { APPDATA: process.env.APPDATA, XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME }
  process.env.APPDATA = dir
  process.env.XDG_CONFIG_HOME = dir

  const w = await mountWorker(worker)
  try {
    w.host.respond('workspace.list', { workspaces: [{ id: LOCAL, kind: 'worktree', name: 'main', project: 'p', projectId: 'p', path: 'C:/p', branch: 'main', hostId: 'local' }], truncated: false })
    w.host.respond('agents.list', { agents: [] })
    await until(() => seen.some((s) => s.path === '/orca/next'))
    await w.emit('agent.status.changed', {
      workspaceId: 'x',
      workspaceListId: LOCAL,
      paneKey: 'a:b',
      terminalId: 'term_00000000-0000-4000-8000-000000000005',
      state: 'waiting',
      receivedAt: 10,
      mainAgent: { state: 'waiting', stateStartedAt: 9 },
      sessionId: 's1',
    })
    await until(() => seen.some((s) => s.path === '/orca/events' && s.body.includes('"s1"')))
    // A screen read (P4): the command reaches the host, the result comes back by id.
    w.host.respond('terminal.read', { lines: ['Do you want to proceed?'], truncated: false })
    command = JSON.stringify({ id: 'c1', kind: 'read', terminalId: 'term_00000000-0000-4000-8000-000000000005' })
    await until(() => seen.some((s) => s.path === '/orca/result'))
    assert.deepEqual(JSON.parse(seen.find((s) => s.path === '/orca/result')!.body), { id: 'c1', ok: true, lines: ['Do you want to proceed?'] })
    assert.equal((w.host.callsOf('terminal.read')[0] as { terminalId: string }).terminalId, 'term_00000000-0000-4000-8000-000000000005')
    assert.ok(seen.every((s) => s.secret === SECRET), 'every request carries the secret')
    const bar = w.host.callsOf('statusBar.update') as { id: string; text?: string }[]
    assert.equal(bar.at(-1)?.text, 'Administratum ✓')
    assert.deepEqual(w.refusals, [], 'no host call outside the declared capabilities')
    assert.ok(w.logs.every((l) => !l.includes(SECRET)), 'the secret is never logged')
  } finally {
    await w.deactivate()
    server.closeAllConnections()
    server.close()
    process.env.APPDATA = saved.APPDATA
    process.env.XDG_CONFIG_HOME = saved.XDG_CONFIG_HOME
    rmSync(dir, { recursive: true, force: true })
  }
})
