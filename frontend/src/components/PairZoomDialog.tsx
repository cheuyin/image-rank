/** Zoom dialog for one pair image: the stored generation at native resolution. */

import { Image, Text } from '@chakra-ui/react'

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
  onClose: () => void
}

export default function PairZoomDialog({ zoom, prompt, onClose }: Props) {
  return (
    <DialogRoot open={zoom !== null} onOpenChange={(e) => !e.open && onClose()}>
      <DialogContent maxW={{ base: '94vw', md: '1100px' }} width="100%">
        <DialogHeader>
          <DialogTitle>Pair image {zoom?.label}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          {zoom && (
            <Image
              src={zoom.url}
              alt={`Zoomed image ${zoom.label} for: ${prompt.slice(0, 80)}`}
              width="100%"
              rounded="lg"
            />
          )}
          <Text color="fg.muted" fontSize="sm" mt={3}>
            Stored generation bytes, shown at native resolution.
          </Text>
        </DialogBody>
        <DialogCloseTrigger />
      </DialogContent>
    </DialogRoot>
  )
}
