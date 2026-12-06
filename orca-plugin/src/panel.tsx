// The Administratum panel in Orca's right sidebar (spec docs/superpowers/specs/2026-12-06-orca-panel-design.md).
// No build step: Orca strips the types and compiles the JSX. What to show is src/panelview.mjs (plain data, tested
// by node in CI); this file only maps it to Orca's components, which never render markup (D24). It asks the worker
// every 2 s while the person can see it (D20, F38).
import { atom, EmptyState, Heading, List, ListItem, plugin, read, RelativeTime, set, Stack, Text, type PanelContext } from 'orca'
import { view } from './panelview.mjs'

const POLL_MS = 2000

type Answer = { state: string; summary?: unknown }
const answer = atom<Answer | null>(null)

async function ask(): Promise<void> {
  try {
    set(answer, (await plugin.request('adm.summary')) as Answer)
  } catch {
    set(answer, { state: 'offline' })
  }
}

export function setup(ctx: PanelContext): void {
  void ask()
  const timer = setInterval(() => {
    if (read(ctx.visible)) void ask()
  }, POLL_MS)
  ctx.subscriptions.push({ dispose: () => clearInterval(timer) })
}

export default function Panel() {
  const a = read(answer)
  if (!a) return <Text muted>Reading Administratum…</Text>
  const v = view(a)
  if (v.note) return <EmptyState title="Administratum" description={v.note} icon="bot" />
  return (
    <Stack gap="md">
      {v.sections.map((s) => (
        <Stack gap="xs" key={s.id}>
          <Heading level={3}>{s.title}</Heading>
          {s.rows.length === 0 ? (
            <Text muted size="sm">{s.empty}</Text>
          ) : (
            <List label={s.title}>
              {s.rows.map((r) => (
                <ListItem
                  key={r.key}
                  title={r.title}
                  description={r.description}
                  onPress={r.terminalId ? () => void plugin.request('adm.focus', { terminalId: r.terminalId }) : undefined}
                >
                  {r.since ? <RelativeTime at={r.since} muted /> : null}
                </ListItem>
              ))}
            </List>
          )}
        </Stack>
      ))}
    </Stack>
  )
}
