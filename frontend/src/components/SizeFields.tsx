/** Aspect ratio + resolution segmented fields with typical-size helper. */

import { Field } from './ui/field'
import { SegmentedControl } from './ui/segmented-control'

interface Props {
  aspect: string
  resolution: string
  dimensions: string
  onAspectChange: (aspect: string) => void
  onResolutionChange: (resolution: string) => void
}

export default function SizeFields({ aspect, resolution, dimensions, onAspectChange, onResolutionChange }: Props) {
  return (
    <>
      <Field label="Aspect ratio" helperText={`Typical output ${dimensions} at ${resolution}`}>
        <SegmentedControl
          aria-label="Aspect ratio"
          items={['1:1', '16:9', '4:3', '3:2', '9:16']}
          value={aspect}
          onValueChange={(e) => e.value && onAspectChange(e.value)}
        />
      </Field>
      <Field label="Resolution" helperText="4K costs more and takes longer: reflected in actuals after the run">
        <SegmentedControl
          aria-label="Resolution"
          items={['1K', '2K', '4K']}
          value={resolution}
          onValueChange={(e) => e.value && onResolutionChange(e.value)}
        />
      </Field>
    </>
  )
}
