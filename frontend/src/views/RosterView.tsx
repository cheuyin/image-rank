import { useState } from 'react'
import { Box, Card, Heading, HStack, Stack, Text } from '@chakra-ui/react'

import QualifyReceiptDialog from '../components/QualifyReceiptDialog'
import RosterInbox from '../components/RosterInbox'
import RosterLabChips from '../components/RosterLabChips'
import RosterLeague from '../components/RosterLeague'
import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'
import { NativeSelectField, NativeSelectRoot } from '../components/ui/native-select'
import { toaster } from '../components/ui/toaster'
import { useLeaderboard } from '../hooks/useLeaderboard'
import type { RosterState } from '../hooks/useRoster'
import type { QualifyPreviewResponse } from '../types'

function toastError(title: string, error: unknown) {
  toaster.create({
    title,
    description: error instanceof Error ? error.message : String(error),
    type: 'error',
  })
}

interface Props {
  roster: RosterState
}

export default function RosterView({ roster }: Props) {
  const { rows: leaderboardRows } = useLeaderboard()
  const rowsBySlug = new Map(leaderboardRows.map((r) => [r.id, r]))
  const [preview, setPreview] = useState<QualifyPreviewResponse | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [selectedLab, setSelectedLab] = useState('')
  const unwatchedLabs = roster.catalogLabs.filter((l) => !l.watched)
  const effectiveLab =
    unwatchedLabs.find((l) => l.lab === selectedLab)?.lab ?? unwatchedLabs[0]?.lab ?? ''

  async function handleQualify(proposalId: string) {
    try {
      setPreview(await roster.previewQualify(proposalId))
    } catch (error) {
      toastError('Could not build qualifying preview', error)
    }
  }

  async function handleConfirmQualify() {
    if (!preview) return
    setConfirming(true)
    try {
      await roster.approveQualify(preview.proposal_id)
      setPreview(null)
      toaster.create({
        title: 'Qualifying started',
        description: 'Pairs appear in Blind Eval once generations finish.',
        type: 'success',
      })
    } catch (error) {
      toastError('Could not start qualifying', error)
    } finally {
      setConfirming(false)
    }
  }

  async function handleDismiss(proposalId: string) {
    try {
      await roster.dismissProposal(proposalId)
    } catch (error) {
      toastError('Could not dismiss suggestion', error)
    }
  }

  async function handleAddLab() {
    if (!effectiveLab) return
    try {
      await roster.addLab(effectiveLab)
    } catch (error) {
      toastError('Could not add lab', error)
    }
  }

  async function handleRemoveLab(lab: string) {
    try {
      await roster.removeLab(lab)
    } catch (error) {
      toastError('Could not remove lab', error)
    }
  }

  return (
    <Stack gap={6}>
      <Box>
        <HStack justify="space-between" align="start" flexWrap="wrap" gap={3}>
          <Box>
            <Heading as="h1" size="xl" tabIndex={-1} _focus={{ outline: 'none' }}>Roster</Heading>
            <Text color="fg.muted">
              The league of {roster.targetSize}. Seats change only by qualifying passes and
              auto-retirements, never by hand.
            </Text>
          </Box>
          <Button variant="outline" colorPalette="brand" onClick={() => void roster.refresh()} loading={roster.loading}>
            Refresh catalog
          </Button>
        </HStack>
      </Box>

      {roster.loadError ? (
        <EmptyState
          title="Couldn't load the roster"
          description={`The backend did not answer: ${roster.loadError}`}
        >
          <Button size="sm" variant="outline" colorPalette="brand" onClick={() => void roster.refresh()}>
            Reload roster
          </Button>
        </EmptyState>
      ) : (
        <>
          <RosterLeague entries={roster.entries} targetSize={roster.targetSize} rowsBySlug={rowsBySlug} loading={roster.loading} />

          <RosterInbox
            proposals={roster.proposals}
            onQualify={(id) => void handleQualify(id)}
            onDismiss={(id) => void handleDismiss(id)}
            onDismissMany={(ids) =>
              void roster.dismissMany(ids).catch((error) => toastError('Could not dismiss suggestions', error))
            }
          />

          <Card.Root>
            <Card.Header>
              <Card.Title as="h2">Big labs</Card.Title>
              <Card.Description>
                New text-to-image models from these labs become suggestions. Editing the list
                changes future suggestions only.
              </Card.Description>
            </Card.Header>
            <Card.Body>
              <Stack gap={3}>
                <RosterLabChips labs={roster.labs} onRemove={(lab) => void handleRemoveLab(lab)} />
                <HStack gap={2}>
                  <NativeSelectRoot width={{ base: '100%', md: '280px' }}>
                    <NativeSelectField
                      aria-label="Catalog lab to watch"
                      value={effectiveLab}
                      onChange={(e) => setSelectedLab(e.target.value)}
                      items={unwatchedLabs.map((l) => ({
                        value: l.lab,
                        label: `${l.lab} (${l.modelCount} models)`,
                      }))}
                      placeholder={
                        roster.loading
                          ? 'Loading catalog labs…'
                          : unwatchedLabs.length === 0
                            ? 'All catalog labs watched'
                            : undefined
                      }
                    />
                  </NativeSelectRoot>
                  <Button variant="outline" colorPalette="brand" onClick={() => void handleAddLab()} disabled={!effectiveLab}>
                    Add lab
                  </Button>
                </HStack>
              </Stack>
            </Card.Body>
          </Card.Root>
        </>
      )}

      <QualifyReceiptDialog
        preview={preview}
        confirming={confirming}
        onClose={() => setPreview(null)}
        onConfirm={() => void handleConfirmQualify()}
      />
    </Stack>
  )
}
