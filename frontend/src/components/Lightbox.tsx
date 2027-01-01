/** Shared full-screen lightbox: modal shell, arrows, Space/Esc/arrow keys, double-click zoom. */

import {
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react'
import { ActionIcon, Modal } from '@mantine/core'
import { LuChevronLeft, LuChevronRight, LuX } from 'react-icons/lu'

import classes from './Lightbox.module.css'

const ZOOM_SCALE = 2

interface ImageProps {
  src: string
  alt: string
}

function LightboxImage({ src, alt }: ImageProps) {
  const [zoomed, setZoomed] = useState(false)
  const [origin, setOrigin] = useState({ x: 50, y: 50 })
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const dragRef = useRef<{ startX: number; startY: number; baseX: number; baseY: number } | null>(
    null,
  )

  const handleDoubleClick = (e: MouseEvent<HTMLImageElement>) => {
    e.stopPropagation()
    if (zoomed) {
      setZoomed(false)
      setPan({ x: 0, y: 0 })
      return
    }
    const rect = e.currentTarget.getBoundingClientRect()
    const x = rect.width > 0 ? ((e.clientX - rect.left) / rect.width) * 100 : 50
    const y = rect.height > 0 ? ((e.clientY - rect.top) / rect.height) * 100 : 50
    setOrigin({ x, y })
    setPan({ x: 0, y: 0 })
    setZoomed(true)
  }

  const handlePointerDown = (e: PointerEvent<HTMLImageElement>) => {
    if (!zoomed || e.button !== 0) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = { startX: e.clientX, startY: e.clientY, baseX: pan.x, baseY: pan.y }
    setDragging(true)
  }

  const handlePointerMove = (e: PointerEvent<HTMLImageElement>) => {
    const active = dragRef.current
    if (!active) return
    setPan({
      x: active.baseX + (e.clientX - active.startX),
      y: active.baseY + (e.clientY - active.startY),
    })
  }

  const endDrag = () => {
    if (!dragRef.current) return
    dragRef.current = null
    setDragging(false)
  }

  const className = [
    classes.image,
    zoomed ? classes.imageZoomed : '',
    dragging ? classes.imageDragging : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      className={className}
      style={
        zoomed
          ? {
              transformOrigin: `${origin.x}% ${origin.y}%`,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${ZOOM_SCALE})`,
            }
          : undefined
      }
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={handleDoubleClick}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    />
  )
}

interface Props {
  opened: boolean
  onClose: () => void
  ariaLabel: string
  imageUrl: string | null | undefined
  imageAlt: string
  closeLabel?: string
  topControls?: ReactNode
  onPrev?: () => void
  onNext?: () => void
  prevDisabled?: boolean
  nextDisabled?: boolean
  prevLabel?: string
  nextLabel?: string
  caption?: ReactNode
}

export default function Lightbox({
  opened,
  onClose,
  ariaLabel,
  imageUrl,
  imageAlt,
  closeLabel = 'Close preview',
  topControls,
  onPrev,
  onNext,
  prevDisabled = false,
  nextDisabled = false,
  prevLabel = 'Previous image',
  nextLabel = 'Next image',
  caption,
}: Props) {
  useEffect(() => {
    if (!opened) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowLeft' && onPrev && !prevDisabled) {
        e.preventDefault()
        onPrev()
      } else if (e.key === 'ArrowRight' && onNext && !nextDisabled) {
        e.preventDefault()
        onNext()
      } else if (e.key === ' ') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [nextDisabled, onClose, onNext, onPrev, opened, prevDisabled])

  const showArrows = Boolean(onPrev || onNext)

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      fullScreen
      withCloseButton={false}
      padding={0}
      transitionProps={{ duration: 120 }}
      aria-label={ariaLabel}
      classNames={{
        content: classes.modalContent,
        body: classes.modalBody,
      }}
    >
      <div className={classes.stage} onClick={onClose}>
        <div className={classes.topControls} onClick={(e) => e.stopPropagation()}>
          {topControls}
          <ActionIcon
            size="lg"
            variant="subtle"
            aria-label={closeLabel}
            className={classes.floatingButton}
            onClick={onClose}
          >
            <LuX size={18} aria-hidden="true" />
          </ActionIcon>
        </div>

        {showArrows && (
          <>
            <ActionIcon
              size="lg"
              variant="subtle"
              aria-label={prevLabel}
              disabled={prevDisabled || !onPrev}
              className={`${classes.navArrow} ${classes.navPrev}`}
              onClick={(e) => {
                e.stopPropagation()
                if (!prevDisabled && onPrev) onPrev()
              }}
            >
              <LuChevronLeft size={20} aria-hidden="true" />
            </ActionIcon>

            <ActionIcon
              size="lg"
              variant="subtle"
              aria-label={nextLabel}
              disabled={nextDisabled || !onNext}
              className={`${classes.navArrow} ${classes.navNext}`}
              onClick={(e) => {
                e.stopPropagation()
                if (!nextDisabled && onNext) onNext()
              }}
            >
              <LuChevronRight size={20} aria-hidden="true" />
            </ActionIcon>
          </>
        )}

        {imageUrl && <LightboxImage key={imageUrl} src={imageUrl} alt={imageAlt} />}
      </div>

      {caption && <div className={classes.captionBar}>{caption}</div>}
    </Modal>
  )
}
