/** Rolling 7-day history grid for direct test generations. */

import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Loader,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { LuCircleAlert, LuTrash2 } from 'react-icons/lu'

import { MODEL_DISPLAY_NAMES } from '../constants/models'
import type { TestGenerationResponse } from '../types'
import { formatPerImage, formatRelativeAge } from '../utils/format'
import { EmptyState } from './EmptyState'
import classes from './GenerateHistory.module.css'

const FRIENDLY_NAMES = new Map(MODEL_DISPLAY_NAMES.map((entry) => [entry.id, entry.name]))

interface Props {
  items: TestGenerationResponse[]
  loading: boolean
  error: string | null
  selectedId: string | null
  deletingIds: Record<string, boolean>
  nowMs: number
  onRetry: () => void
  onSelect: (id: string) => void
  onZoom: (id: string) => void
  onDelete: (id: string) => void
}

function modelLabel(slug: string): string {
  const friendly = FRIENDLY_NAMES.get(slug)
  if (friendly) return friendly
  const tail = slug.split('/')[1]
  return tail || slug
}

export default function GenerateHistory({
  items,
  loading,
  error,
  selectedId,
  deletingIds,
  nowMs,
  onRetry,
  onSelect,
  onZoom,
  onDelete,
}: Props) {
  return (
    <Stack gap="sm">
      <Group justify="space-between" align="baseline" gap="sm" wrap="wrap">
        <Group gap="xs" align="center">
          <Title order={2} size="h3">
            History
          </Title>
          <Badge variant="default" size="sm">
            {items.length}
          </Badge>
        </Group>
        <Text size="xs">Rolling 7 days; older images expire automatically.</Text>
      </Group>

      {loading ? (
        <Text size="sm">Loading history...</Text>
      ) : error ? (
        <EmptyState
          title="Couldn't load history"
          description={`The backend did not answer: ${error}`}
        >
          <Button size="sm" variant="default" onClick={onRetry}>
            Reload history
          </Button>
        </EmptyState>
      ) : items.length === 0 ? (
        <EmptyState
          title="No test images yet"
          description="Images you generate here appear in this 7-day rolling history."
        />
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2, md: 3, lg: 4 }} spacing="sm">
          {items.map((item) => {
            const isSelected = item.id === selectedId
            const isActive = item.status === 'queued' || item.status === 'running'
            const isFailed = item.status === 'failed'
            const costLabel =
              item.status === 'completed' && item.cost_usd !== null
                ? formatPerImage(item.cost_usd)
                : '–'

            return (
              <Paper
                key={item.id}
                withBorder
                className={`${classes.card}${isSelected ? ` ${classes.cardSelected}` : ''}`}
              >
                <button
                  type="button"
                  className={classes.selectButton}
                  aria-pressed={isSelected}
                  onClick={() => onSelect(item.id)}
                  onDoubleClick={() => {
                    if (item.status === 'completed' && item.image_url) {
                      onZoom(item.id)
                    }
                  }}
                >
                  <div className={classes.thumbFrame}>
                    {item.status === 'completed' && item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.prompt_text.slice(0, 80)}
                        className={classes.thumbImage}
                        loading="lazy"
                      />
                    ) : isActive ? (
                      <Stack gap={6} align="center">
                        <Loader size="sm" />
                        <Badge variant="dot" color="indigo" size="sm">
                          {item.status === 'queued' ? 'Queued' : 'Running'}
                        </Badge>
                      </Stack>
                    ) : (
                      <Stack gap={6} align="center">
                        <LuCircleAlert size={20} aria-hidden="true" />
                        <Badge variant="dot" color="red" size="sm">
                          Failed
                        </Badge>
                      </Stack>
                    )}
                  </div>

                  <Stack gap={4} className={classes.cardBody}>
                    <Text
                      size="sm"
                      fw={600}
                      truncate
                      title={item.model_slug}
                      className={classes.modelName}
                    >
                      {modelLabel(item.model_slug)}
                    </Text>
                    <Group gap={4} wrap="wrap">
                      {item.aspect_ratio && (
                        <Badge variant="default" size="sm">
                          {item.aspect_ratio}
                        </Badge>
                      )}
                      {item.quality && (
                        <Badge variant="default" size="sm">
                          {item.quality}
                        </Badge>
                      )}
                      {item.resolution && (
                        <Badge variant="default" size="sm">
                          {item.resolution}
                        </Badge>
                      )}
                    </Group>
                  </Stack>
                </button>

                <Group justify="space-between" align="center" gap="xs" className={classes.cardFooter}>
                  <Text size="xs" className={classes.tabular}>
                    {costLabel} · {formatRelativeAge(item.created_at, nowMs)}
                  </Text>
                  {(item.status === 'completed' || isFailed) && (
                    <ActionIcon
                      size="sm"
                      variant="default"
                      color="red"
                      loading={Boolean(deletingIds[item.id])}
                      aria-label={`Delete test image from ${item.model_slug}`}
                      onClick={() => onDelete(item.id)}
                    >
                      <LuTrash2 size={14} aria-hidden="true" />
                    </ActionIcon>
                  )}
                </Group>
              </Paper>
            )
          })}
        </SimpleGrid>
      )}
    </Stack>
  )
}
