/** Suggestions inbox: pending candidates awaiting approval + the system log. */

import { Fragment } from 'react'
import { Badge, Box, Button, Divider, Group, Paper, Stack, Text, Title } from '@mantine/core'

import type { RosterProposalResponse } from '../types'
import { formatPerImage } from '../utils/format'
import { displayModelName } from '../utils/mapLeaderboard'

function payloadText(payload: Record<string, unknown>, key: string): string | null {
  const value = payload[key]
  return typeof value === 'string' && value !== '' ? value : null
}

function payloadNumber(payload: Record<string, unknown>, key: string): number | null {
  const value = payload[key]
  return typeof value === 'number' ? value : null
}

function payloadList(payload: Record<string, unknown>, key: string): string[] {
  const value = payload[key]
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
}

function logLine(proposal: RosterProposalResponse): string {
  const name = displayModelName(proposal.model_slug)
  if (proposal.kind === 'retire') {
    const reason = payloadText(proposal.payload, 'reason')
    if (reason === 'manually retired') return `${name} manually retired`
    return `${name} auto-retired: ${reason ?? 'vanished from catalog'}`
  }
  if (proposal.kind === 'promotion') {
    const swapped = payloadText(proposal.payload, 'swapped_out_slug')
    const mode = payloadText(proposal.payload, 'mode')
    return swapped
      ? `${name} promoted (swap): ${displayModelName(swapped)} relegated`
      : `${name} promoted (${mode ?? 'seat filled'})`
  }
  if (proposal.status === 'dismissed') return `${name} suggestion dismissed`
  if (proposal.status === 'completed') {
    const outcome = payloadText(proposal.payload, 'outcome')
    const reason = payloadText(proposal.payload, 'fail_reason')
    if (outcome === 'promoted') return `${name} passed qualifying and took a seat`
    if (outcome === 'failed') return `${name} failed qualifying${reason ? `: ${reason}` : ''} (archived)`
    return `${name} qualifying finished`
  }
  if (proposal.status === 'approved') return `${name} qualifying in progress`
  return name
}

interface Props {
  proposals: RosterProposalResponse[]
  onQualify: (proposalId: string) => void
  onDismiss: (proposalId: string) => void
  onDismissMany: (proposalIds: string[]) => void
}

export default function RosterInbox({ proposals, onQualify, onDismiss, onDismissMany }: Props) {
  const pending = proposals.filter((p) => p.kind === 'candidate' && p.status === 'pending')
  const log = proposals.filter((p) => p.status !== 'pending').slice(0, 12)
  const byLab = new Map<string, RosterProposalResponse[]>()
  for (const proposal of pending) {
    const group = byLab.get(proposal.lab) ?? []
    group.push(proposal)
    byLab.set(proposal.lab, group)
  }
  const groups = [...byLab.entries()].sort(([a], [b]) => a.localeCompare(b))

  return (
    <Paper withBorder p="lg">
      <Stack gap="md">
        <Box>
          <Title order={2} size="h3">
            Suggestions inbox
          </Title>
          <Text size="sm">
            New big-lab models that passed free screening. Nothing runs until you approve.
          </Text>
        </Box>

        {pending.length === 0 ? (
          <Text size="sm">
            No pending candidates. New big-lab text-to-image models appear here after a catalog
            refresh.
          </Text>
        ) : (
          <Stack gap="md">
            {groups.map(([lab, items]) => (
              <Stack key={lab} gap={0}>
                <Group justify="space-between" py={4}>
                  <Text size="xs" fw={600} tt="uppercase">
                    {lab} · {items.length}
                  </Text>
                  {items.length > 1 && (
                    <Button
                      size="compact-xs"
                      variant="default"
                      aria-label={`Dismiss all ${items.length} ${lab} candidates`}
                      onClick={() => onDismissMany(items.map((p) => p.id))}
                    >
                      Dismiss all
                    </Button>
                  )}
                </Group>
                {items.map((proposal, idx) => {
                  const price = payloadNumber(proposal.payload, 'price_est_usd')
                  const capabilities = payloadList(proposal.payload, 'capabilities')
                  const endpointCount = payloadNumber(proposal.payload, 'endpoint_count')
                  return (
                    <Fragment key={proposal.id}>
                      {idx > 0 && <Divider />}
                      <Group justify="space-between" align="flex-start" gap="sm" py="sm">
                        <Box flex={1} miw={0}>
                          <Group gap="xs">
                            <Text fw={500} size="sm">
                              {payloadText(proposal.payload, 'name') ?? displayModelName(proposal.model_slug)}
                            </Text>
                            <Badge variant="default" size="sm">
                              {proposal.lab}
                            </Badge>
                            {capabilities.map((cap) => (
                              <Badge key={cap} variant="default" size="sm">
                                {cap}
                              </Badge>
                            ))}
                          </Group>
                          <Text size="xs" ff="monospace">
                            {proposal.model_slug}
                            {price !== null
                              ? ` · ~${formatPerImage(price)}/img (catalog est.)`
                              : ' · price unknown'}
                            {endpointCount !== null ? ` · ${endpointCount} endpoint(s)` : ''}
                          </Text>
                        </Box>
                        <Group gap="xs">
                          <Button size="xs" variant="default" onClick={() => onDismiss(proposal.id)}>
                            Dismiss
                          </Button>
                          <Button
                            size="xs"
                            aria-label={`Qualify ${proposal.model_slug}`}
                            onClick={() => onQualify(proposal.id)}
                          >
                            Qualify...
                          </Button>
                        </Group>
                      </Group>
                    </Fragment>
                  )
                })}
              </Stack>
            ))}
          </Stack>
        )}

        {log.length > 0 && (
          <Stack gap={4}>
            <Divider mb="xs" />
            <Text fw={600} size="sm">
              Log
            </Text>
            {log.map((proposal) => (
              <Text key={proposal.id} size="xs">
                {new Date(proposal.created_at).toLocaleDateString()} · {logLine(proposal)}
              </Text>
            ))}
          </Stack>
        )}
      </Stack>
    </Paper>
  )
}
