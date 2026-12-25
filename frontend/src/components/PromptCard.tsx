/** Gallery card for one prompt bank entry with its sample thumbnail. */

import { AspectRatio, Badge, Button, Card, Group, Image, Stack, Text } from '@mantine/core'
import { LuImage } from 'react-icons/lu'

import type { PromptEntry } from '../types'
import { formatPerImage } from '../utils/format'
import classes from './PromptCard.module.css'

interface Props {
  prompt: PromptEntry
  generating: boolean
  onPreview: (prompt: PromptEntry) => void
  onEdit: (prompt: PromptEntry) => void
  onGenerateSample: (prompt: PromptEntry) => void
}

function shortModelName(slug: string | null): string | null {
  if (!slug) return null
  const parts = slug.split('/')
  return parts[parts.length - 1] ?? slug
}

export default function PromptCard({
  prompt,
  generating,
  onPreview,
  onEdit,
  onGenerateSample,
}: Props) {
  const isOutdated =
    prompt.sampleImageUrl !== null &&
    prompt.samplePromptVersion !== null &&
    prompt.samplePromptVersion < prompt.version
  const modelLabel = shortModelName(prompt.sampleModelSlug)

  return (
    <Card withBorder padding="md" className={classes.card}>
      <Card.Section className={classes.mediaSection}>
        <AspectRatio ratio={4 / 3}>
          {prompt.sampleImageUrl ? (
            <button
              type="button"
              className={classes.mediaButton}
              aria-label={`Inspect sample image for ${prompt.label}`}
              onClick={() => onPreview(prompt)}
            >
              <Image
                src={prompt.sampleImageUrl}
                alt={`Sample image for prompt "${prompt.label}"`}
                className={classes.mediaImage}
                loading="lazy"
              />
            </button>
          ) : (
            <Stack gap="xs" align="center" justify="center" p="md">
              <div className={classes.placeholderIcon} aria-hidden="true">
                <LuImage size={18} />
              </div>
              <Text size="xs" fw={500}>
                Sample image placeholder
              </Text>
              <Button
                size="xs"
                variant="default"
                loading={generating}
                disabled={generating}
                onClick={() => onGenerateSample(prompt)}
              >
                Generate sample
              </Button>
            </Stack>
          )}
        </AspectRatio>
        {isOutdated && (
          <Badge color="yellow" autoContrast size="xs" className={classes.outdatedBadge}>
            Outdated (v{prompt.samplePromptVersion})
          </Badge>
        )}
      </Card.Section>

      <Stack gap="xs" mt="sm" className={classes.body}>
        <Group justify="space-between" align="flex-start" wrap="nowrap" gap="xs">
          <Text fw={600} size="sm" lineClamp={1} miw={0}>
            {prompt.label}
          </Text>
          <Badge variant="default" size="sm">
            v{prompt.version}
          </Badge>
        </Group>
        {prompt.tag && (
          <div>
            <Badge variant="default" size="xs">
              {prompt.tag}
            </Badge>
          </div>
        )}
        <Text size="sm" lineClamp={3}>
          {prompt.prompt}
        </Text>
      </Stack>

      <Group justify="space-between" align="center" wrap="nowrap" gap="xs" pt="sm" className={classes.footer}>
        <Text size="xs" ff="monospace" truncate className={classes.metaText}>
          {modelLabel
            ? `${modelLabel}${prompt.sampleCostUsd !== null ? ` · ${formatPerImage(prompt.sampleCostUsd)}` : ''}`
            : 'No preview'}
        </Text>
        <Group gap="xs" wrap="nowrap" className={classes.actions}>
          {prompt.sampleImageUrl && (
            <Button
              size="compact-xs"
              variant="default"
              loading={generating}
              disabled={generating}
              aria-label={`Regenerate sample for ${prompt.label}`}
              onClick={() => onGenerateSample(prompt)}
            >
              Regenerate
            </Button>
          )}
          <Button
            size="compact-xs"
            variant="default"
            aria-label={`Edit prompt ${prompt.label}`}
            onClick={() => onEdit(prompt)}
          >
            Edit
          </Button>
        </Group>
      </Group>
    </Card>
  )
}
