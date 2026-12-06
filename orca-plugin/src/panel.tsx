// The Administratum panel in Orca's right sidebar (spec docs/superpowers/specs/2026-12-06-orca-panel-design.md).
// No build step: Orca strips the types and compiles the JSX. What to show is src/panelview.mjs (plain data, tested
// by node in CI); this file only maps it to Orca's components, which never render markup (D24). It asks the worker
// every 2 s while the person can see it (D20, F38).
import { atom, Badge, Box, EmptyState, Heading, Image, KeyValue, List, ListItem, plugin, read, RelativeTime, Row, set, Stack, Text, type PanelContext } from 'orca'
import { banner, view } from './panelview.mjs'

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

// The theme lives in the banner, the one of the theme chosen in Administratum (tools/orca_banner.mjs draws them from
// the app's sprites, O11); the rest is Orca's own components and tones, so the panel follows Orca's light and dark
// themes (F43). The border gives the dark strip an edge on a light sidebar (F47).
const Banner = ({ src }: { src: string }) => (
  <Box border radius="md">
    <Image src={src} alt="" size="full" rounded />
  </Box>
)

export default function Panel() {
  const a = read(answer)
  if (!a) return <Stack gap="md"><Banner src={banner(null)} /><Text muted>Reading Administratum…</Text></Stack>
  const v = view(a)
  if (v.note) return <Stack gap="md"><Banner src={v.banner} /><EmptyState title="Administratum" description={v.note} icon="bot" /></Stack>
  return (
    <Stack gap="md">
      <Banner src={v.banner} />
      {v.sections.map((s) => (
        <Stack gap="xs" key={s.id}>
          <Row justify="between" align="center">
            <Heading level={3}>{s.title}</Heading>
            {s.kind === 'list' && s.count > 0 ? <Badge tone={s.tone}>{s.count}</Badge> : null}
          </Row>
          {s.kind === 'state' ? (
            <KeyValue label={s.title} items={s.items} />
          ) : s.rows.length === 0 ? (
            <Text muted size="sm">{s.empty}</Text>
          ) : (
            <Box border={s.tone === 'neutral' ? true : s.tone} radius="md">
              <List label={s.title}>
                {s.rows.map((r) => (
                  <ListItem
                    key={r.key}
                    icon={r.icon}
                    title={r.title}
                    description={r.description}
                    onPress={r.terminalId ? () => void plugin.request('adm.focus', { terminalId: r.terminalId }) : undefined}
                  >
                    {r.since ? <RelativeTime at={r.since} format="short" muted /> : null}
                  </ListItem>
                ))}
              </List>
            </Box>
          )}
        </Stack>
      ))}
    </Stack>
  )
}
