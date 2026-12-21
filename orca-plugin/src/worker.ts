// The Administratum plugin's worker: wires `bridge.mjs` to Orca's worker API. The logic lives in bridge.mjs and
// protocol.mjs (plain JavaScript, checked by node in CI); this file only passes in the effects.
import type { OrcaWorkerApi } from 'orca/worker'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createBridge, settingsPath, STATUS } from './bridge.mjs'

let bridge: ReturnType<typeof createBridge> | null = null

export default function activate(orca: OrcaWorkerApi): void {
  const path = settingsPath(process.platform, process.env, homedir(), join)
  bridge = createBridge({
    fetch: (url: string, init: RequestInit) => fetch(url, init),
    readSettings: () => {
      if (!path) throw new Error('no config folder')
      return readFileSync(path, 'utf8')
    },
    call: (method: string, params: unknown) => (orca.host.call as (m: string, p: unknown) => Promise<unknown>)(method, params),
    status: (state: keyof typeof STATUS) => {
      orca.host.call('statusBar.update', { id: 'adm', ...STATUS[state] }).catch(() => {})
    },
    log: (message: string) => orca.log(message),
    sleep: (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
    clearTimeout: (t: ReturnType<typeof setTimeout>) => clearTimeout(t),
    now: () => Date.now(),
    // The worker API gives the host API version, not Orca's own.
    orcaVersion: `api ${orca.api.major}.${orca.api.minor}`,
  })
  orca.events.on('agent.status.changed', (p) => { bridge?.onAgent(p) })
  orca.events.on('workspace.created', (p) => { bridge?.onWorkspaceCreated(p) })
  orca.events.on('workspace.removed', (p) => { bridge?.onWorkspaceRemoved(p) })
  orca.events.on('workspace.changed', (p) => { bridge?.onWorkspaceChanged(p) })
  // The panel (panel/index.html): its data and a petition row's click.
  orca.panels.handle('adm.summary', async () => (await bridge?.panelSummary()) ?? { state: 'offline' })
  orca.panels.handle('adm.focus', async (input) => (await bridge?.panelFocus(input)) ?? { focused: false })
  orca.panels.handle('adm.act', async (input) => (await bridge?.panelAct(input)) ?? { ok: false, error: 'offline' })
  void bridge.run()
}

export function deactivate(): void {
  bridge?.stop()
  bridge = null
}
