/** Shared full-screen lightbox: modal shell, arrows, Space/Esc/arrow keys, caption bar. */

import { type ReactNode, useEffect } from 'react'
import { ActionIcon, Modal } from '@mantine/core'
import { LuChevronLeft, LuChevronRight, LuX } from 'react-icons/lu'

import classes from './Lightbox.module.css'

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

        {imageUrl && (
          <img
            src={imageUrl}
            alt={imageAlt}
            className={classes.image}
            onClick={(e) => e.stopPropagation()}
          />
        )}
      </div>

      {caption && <div className={classes.captionBar}>{caption}</div>}
    </Modal>
  )
}
