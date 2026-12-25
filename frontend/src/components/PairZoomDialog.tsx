/** Zoom dialog for one pair image, constrained to fit inside the viewport. */

import { useEffect } from 'react'
import { HStack, Image, Text } from '@chakra-ui/react'

import { Button } from './ui/button'
import {
  DialogBody,
  DialogCloseTrigger,
  DialogContent,
  DialogHeader,
  DialogRoot,
  DialogTitle,
} from './ui/dialog'

interface Props {
  zoom: { url: string; label: 'A' | 'B' } | null
  prompt: string
  onSelectSide: (side: 'A' | 'B') => void
  onClose: () => void
}

export default function PairZoomDialog({ zoom, prompt, onSelectSide, onClose }: Props) {
  useEffect(() => {
    if (zoom === null) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        onSelectSide('A')
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        onSelectSide('B')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [zoom, onSelectSide])

  return (
    <DialogRoot open={zoom !== null} placement="center" onOpenChange={(e) => !e.open && onClose()}>
      <DialogContent
        maxW={{ base: '94vw', md: '1040px' }}
        maxH="90dvh"
        width="100%"
        display="flex"
        flexDirection="column"
        overflow="hidden"
      >
        <DialogHeader py={3}>
          <DialogTitle srOnly>Inspect {zoom?.label}</DialogTitle>
          <HStack gap={1} role="group" aria-label="Switch zoomed image">
            {(['A', 'B'] as const).map((side) => (
              <Button
                key={side}
                size="xs"
                bg={zoom?.label === side ? 'primarySolid' : undefined}
                color={zoom?.label === side ? 'primarySolidFg' : undefined}
                variant={zoom?.label === side ? 'solid' : 'ghost'}
                colorPalette="brand"
                aria-pressed={zoom?.label === side}
                onClick={() => onSelectSide(side)}
              >
                {side}
              </Button>
            ))}
          </HStack>
        </DialogHeader>
        <DialogBody flex="1" minH={0} pt={0} pb={4} overflow="hidden">
          {zoom && (
            <Image
              src={zoom.url}
              alt={`Zoomed ${zoom.label} for: ${prompt.slice(0, 80)}`}
              maxH="calc(90dvh - 120px)"
              maxW="100%"
              width="auto"
              height="auto"
              objectFit="contain"
              mx="auto"
              display="block"
              rounded="lg"
            />
          )}
          <Text color="fg.muted" fontSize="xs" mt={2} textAlign="center">
            Use ← and → to switch between A and B.
          </Text>
        </DialogBody>
        <DialogCloseTrigger />
      </DialogContent>
    </DialogRoot>
  )
}
