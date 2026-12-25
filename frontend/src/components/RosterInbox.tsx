/** Suggestions inbox: pending candidates awaiting approval + the system log. */

import { Badge, Box, Card, HStack, Stack, Text } from '@chakra-ui/react'

import { Button } from './ui/button'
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
  if (proposal.kind === 'retire') return `${name} auto-retired: vanished from catalog`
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
    <Card.Root>
      <Card.Header>
        <Card.Title as="h2">Suggestions inbox</Card.Title>
        <Card.Description>
          New big-lab models that passed free screening. Nothing runs until you approve.
        </Card.Description>
      </Card.Header>
      <Card.Body>
        <Stack gap={4}>
          {pending.length === 0 ? (
            <Text color="fg.muted" fontSize="sm">
              No pending candidates. New big-lab text-to-image models appear here after a catalog
              refresh.
            </Text>
          ) : (
            groups.map(([lab, items]) => (
              <Stack key={lab} gap={0}>
                <HStack justify="space-between" py={1}>
                  <Text fontSize="xs" fontWeight="semibold" color="fg.muted" textTransform="uppercase" letterSpacing="wide">
                    {lab} · {items.length}
                  </Text>
                  {items.length > 1 && (
                    <Button
                      size="2xs"
                      variant="ghost"
                      colorPalette="gray"
                      aria-label={`Dismiss all ${items.length} ${lab} candidates`}
                      onClick={() => onDismissMany(items.map((p) => p.id))}
                    >
                      Dismiss all
                    </Button>
                  )}
                </HStack>
                {items.map((proposal) => {
              const price = payloadNumber(proposal.payload, 'price_est_usd')
              const capabilities = payloadList(proposal.payload, 'capabilities')
              const endpointCount = payloadNumber(proposal.payload, 'endpoint_count')
              return (
                <HStack key={proposal.id} justify="space-between" align="start" gap={3} flexWrap="wrap" py={2} borderBottomWidth="1px" borderColor="border.subtle">
                  <Box minWidth={0} flex="1">
                    <HStack gap={2} flexWrap="wrap">
                      <Text fontWeight="medium">{payloadText(proposal.payload, 'name') ?? displayModelName(proposal.model_slug)}</Text>
                      <Badge colorPalette="brand" variant="subtle">{proposal.lab}</Badge>
                      {capabilities.map((cap) => (
                        <Badge key={cap} colorPalette="gray" variant="subtle">{cap}</Badge>
                      ))}
                    </HStack>
                    <Text color="fg.muted" fontSize="xs" fontFamily="mono" overflowWrap="anywhere">
                      {proposal.model_slug}
                      {price !== null ? ` · ~${formatPerImage(price)}/img (catalog est.)` : ' · price unknown'}
                      {endpointCount !== null ? ` · ${endpointCount} endpoint(s)` : ''}
                    </Text>
                  </Box>
                  <HStack gap={2}>
                    <Button size="sm" variant="outline" onClick={() => onDismiss(proposal.id)}>
                      Dismiss
                    </Button>
                    <Button
                      size="sm"
                      bg="primarySolid"
                      color="primarySolidFg"
                      colorPalette="brand"
                      aria-label={`Qualify ${proposal.model_slug}`}
                      onClick={() => onQualify(proposal.id)}
                    >
                      Qualify…
                    </Button>
                  </HStack>
                </HStack>
                )
                })}
              </Stack>
            ))
          )}

          {log.length > 0 && (
            <Stack gap={1}>
              <Text fontWeight="semibold" fontSize="sm">Log</Text>
              {log.map((proposal) => (
                <Text key={proposal.id} color="fg.muted" fontSize="xs">
                  {new Date(proposal.created_at).toLocaleDateString()} · {logLine(proposal)}
                </Text>
              ))}
            </Stack>
          )}
        </Stack>
      </Card.Body>
    </Card.Root>
  )
}
