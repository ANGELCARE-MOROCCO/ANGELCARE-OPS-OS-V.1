'use client'

import { useRef, type ReactNode } from 'react'
import styles from './living-marketplace.module.css'

/** Native touch scrolling; mouse drag starts only after movement, preserving clicks. */
export function CommerceRail({ children, label, locale = 'fr', compact = false, className = '' }: {
  children: ReactNode; label: string; locale?: 'fr' | 'en' | 'ar'; compact?: boolean; className?: string
}) {
  const rail = useRef<HTMLDivElement>(null)
  const gesture = useRef({ x: 0, scroll: 0, pointer: -1, moved: false })
  const suppressClick = useRef(false)
  const move = (direction: -1 | 1) => {
    const el = rail.current
    if (!el) return
    const rtl = getComputedStyle(el).direction === 'rtl'
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: direction * (rtl ? -1 : 1) * Math.max(180, el.clientWidth * .8), behavior: reduced ? 'auto' : 'smooth' })
  }
  const end = () => {
    const el = rail.current, drag = gesture.current
    if (drag.pointer < 0) return
    if (el?.hasPointerCapture(drag.pointer)) el.releasePointerCapture(drag.pointer)
    if (drag.moved) suppressClick.current = true
    drag.pointer = -1
    drag.moved = false
    if (el) delete el.dataset.dragging
  }
  return <div className={styles.railShell} data-compact={compact || undefined}>
    <div className={`${styles.commerceRail} ${className}`} ref={rail} tabIndex={0} role="region" aria-label={label}
      onDragStart={event => event.preventDefault()}
      onKeyDown={event => {
        if (event.target !== event.currentTarget) return
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault()
          const rtl = locale === 'ar'
          move(event.key === 'ArrowRight' ? (rtl ? -1 : 1) : (rtl ? 1 : -1))
        }
      }}
      onPointerDown={event => {
        suppressClick.current = false
        if (event.pointerType !== 'mouse' || event.button !== 0 || (event.target as HTMLElement).closest('button,input,select,textarea,summary')) return
        gesture.current = { x: event.clientX, scroll: event.currentTarget.scrollLeft, pointer: event.pointerId, moved: false }
      }}
      onPointerMove={event => {
        const drag = gesture.current
        if (drag.pointer !== event.pointerId) return
        const delta = event.clientX - drag.x
        if (!drag.moved && Math.abs(delta) < 6) return
        if (!drag.moved) {
          drag.moved = true
          event.currentTarget.setPointerCapture(event.pointerId)
          event.currentTarget.dataset.dragging = 'true'
        }
        event.preventDefault()
        event.currentTarget.scrollLeft = drag.scroll - delta
      }}
      onPointerUp={end} onPointerCancel={end}
      onPointerLeave={() => { if (!gesture.current.moved) gesture.current.pointer = -1 }}
      onClickCapture={event => {
        if (suppressClick.current) { event.preventDefault(); event.stopPropagation(); suppressClick.current = false }
      }}>
      {children}
    </div>
  </div>
}
