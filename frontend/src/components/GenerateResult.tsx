/** Result stage for the selected direct test generation. */

import { useState } from 'react'
import {
  Alert,
  Badge,
  Button,
  Divider,
  Group,
  Loader,
  Modal,
  Paper,
  Stack,
  Text,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { LuCopy, LuDownload, LuMaximize2, LuRotateCcw, LuTrash2 } from 'react-icons/lu'

import type { TestGenerationResponse } from '../types'
import {
  formatExpiryCountdown,
  formatLatency,
  formatPerImage,
  formatRelativeAge,
} from '../utils/format'
import classes from './GenerateResult.module.css'

interface Props {
  item: TestGenerationResponse | null
  deleting: boolean
  nowMs: number
  onReuseSettings: (item: TestGenerationResponse) => void
  onDelete: (id: string) => void
}

function formatElapsed(createdIso: string, nowMs: number): string {
  const createdMs = Date.parse(createdIso)
  if (Number.isNaN(createdMs)) return '0s'
  const sec = Math.max(0, Math.floor((nowMs - createdMs) / 1000))
  return `${sec}s`
}

export default function GenerateResult({ item, deleting, nowMs, onReuseSettings, onDelete }: Props) {
  const [zoomOpen, setZoomOpen] = useState(false)

  const handleCopyPrompt = async () => {
    if (!item) return
    try {
      await navigator.clipboard.writeText(item.prompt_text)
      notifications.show({ title: 'Prompt copied', message: item.model_slug, color: 'green' })
    } catch {
      notifications.show({
        title: 'Could not copy prompt',
        message: 'Clipboard access was denied by the browser.',
        color: 'red',
      })
    }
  }

  if (!item) {
    return (
      <Paper withBorder p="md">
        <div className={classes.stage}>
          <Stack gap={4} align="center" maw={360}>
            <Text size="sm" fw={600}>
              Ready to test
            </Text>
            <Text size="sm" ta="center">
              Choose a model and enter a prompt to generate a test image outside blind eval.
            </Text>
          </Stack>
        </div>
      </Paper>
    )
  }

  const isActive = item.status === 'queued' || item.status === 'running'
  const isOverEstimate =
    item.cost_usd !== null &&
    item.estimated_cost_usd !== null &&
    item.estimated_cost_usd > 0 &&
    item.cost_usd > item.estimated_cost_usd * 1.5

  return (
    <Paper withBorder p="md">
      <Stack gap="md">
        {isActive && (
          <div className={classes.stage} aria-live="polite">
            <Stack gap="xs" align="center" maw={420}>
              <Loader size="md" />
              <Badge variant="dot" color="indigo" size="sm">
                {item.status === 'queued' ? 'Queued' : 'Generating'}
              </Badge>
              <Text size="sm" fw={600} className={classes.mono}>
                {item.model_slug} · {formatElapsed(item.created_at, nowMs)}
              </Text>
              <Text size="xs" ta="center" lineClamp={3}>
                {item.prompt_text}
              </Text>
              <Text size="xs" ta="center">
                In-flight generations continue across reloads and typically take 6 to 70s.
              </Text>
            </Stack>
          </div>
        )}

        {item.status === 'failed' && (
          <Stack gap="md">
            <Alert color="red" title="Generation failed">
              <Text size="sm">{item.error ?? 'Unknown provider error.'}</Text>
            </Alert>
            <Text size="sm">{item.prompt_text}</Text>
            <Group gap="xs">
              <Button
                variant="default"
                size="sm"
                leftSection={<LuRotateCcw size={14} aria-hidden="true" />}
                onClick={() => onReuseSettings(item)}
              >
                Reuse settings
              </Button>
              <Button
                variant="default"
                color="red"
                size="sm"
                loading={deleting}
                leftSection={<LuTrash2 size={14} aria-hidden="true" />}
                onClick={() => onDelete(item.id)}
              >
                Delete
              </Button>
            </Group>
          </Stack>
        )}

        {item.status === 'completed' && item.image_url && (
          <>
            <div className={classes.stage}>
              <button
                type="button"
                className={classes.imageButton}
                aria-label="Open full-size image preview"
                onClick={() => setZoomOpen(true)}
              >
                <img
                  src={item.image_url}
                  alt={item.prompt_text.slice(0, 120)}
                  className={classes.previewImage}
                />
              </button>
            </div>

            <Group gap="xs" wrap="wrap">
              {item.download_url && (
                <Button
                  component="a"
                  href={item.download_url}
                  download
                  variant="default"
                  size="sm"
                  leftSection={<LuDownload size={14} aria-hidden="true" />}
                >
                  Download
                </Button>
              )}
              <Button
                variant="default"
                size="sm"
                leftSection={<LuRotateCcw size={14} aria-hidden="true" />}
                onClick={() => onReuseSettings(item)}
              >
                Reuse settings
              </Button>
              <Button
                variant="default"
                size="sm"
                leftSection={<LuCopy size={14} aria-hidden="true" />}
                onClick={() => void handleCopyPrompt()}
              >
                Copy prompt
              </Button>
              <Button
                variant="default"
                size="sm"
                leftSection={<LuMaximize2 size={14} aria-hidden="true" />}
                onClick={() => setZoomOpen(true)}
              >
                Zoom
              </Button>
              <Button
                variant="default"
                color="red"
                size="sm"
                loading={deleting}
                leftSection={<LuTrash2 size={14} aria-hidden="true" />}
                onClick={() => onDelete(item.id)}
              >
                Delete
              </Button>
            </Group>

            <Text size="sm">{item.prompt_text}</Text>

            <Stack gap="xs" className={classes.provenance}>
              <Group gap="xs" wrap="wrap" align="center">
                <Text size="xs" fw={600} className={classes.mono}>
                  {item.model_slug}
                </Text>
                {item.provider_name && <Badge variant="default" size="sm">{item.provider_name}</Badge>}
                {item.aspect_ratio && <Badge variant="default" size="sm">{item.aspect_ratio}</Badge>}
                {item.quality && <Badge variant="default" size="sm">{item.quality}</Badge>}
                {item.resolution && <Badge variant="default" size="sm">{item.resolution}</Badge>}
                {isOverEstimate && (
                  <Badge variant="dot" color="yellow" size="sm">
                    Above est.
                  </Badge>
                )}
              </Group>

              <Divider />

              <Group gap="md" wrap="wrap">
                <Text size="xs" className={classes.mono}>
                  Size: {item.width && item.height ? `${item.width}x${item.height}` : '–'}
                </Text>
                <Text size="xs" className={classes.mono}>
                  Billed: {item.cost_usd !== null ? formatPerImage(item.cost_usd) : '–'}
                </Text>
                <Text size="xs" className={classes.mono}>
                  Est.:{' '}
                  {item.estimated_cost_usd !== null
                    ? formatPerImage(item.estimated_cost_usd)
                    : '–'}
                </Text>
                <Text size="xs" className={classes.mono}>
                  Latency: {item.latency_ms !== null ? formatLatency(item.latency_ms / 1000) : '–'}
                </Text>
                <Text size="xs" className={classes.tabular}>
                  {formatRelativeAge(item.created_at, nowMs)} ·{' '}
                  {formatExpiryCountdown(item.expires_at, nowMs)}
                </Text>
              </Group>
              {item.provider_generation_id && (
                <Text size="xs" className={classes.mono}>
                  ID: {item.provider_generation_id}
                </Text>
              )}
            </Stack>
          </>
        )}
      </Stack>

      <Modal
        opened={zoomOpen && item.image_url !== null}
        onClose={() => setZoomOpen(false)}
        title="Image preview"
        size="xl"
        centered
      >
        {item.image_url && (
          <Stack gap="sm">
            <img
              src={item.image_url}
              alt={item.prompt_text.slice(0, 120)}
              className={classes.zoomImage}
            />
            <Text size="sm">{item.prompt_text}</Text>
          </Stack>
        )}
      </Modal>
    </Paper>
  )
}
