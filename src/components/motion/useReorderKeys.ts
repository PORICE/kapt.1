import { useRef, useState, type KeyboardEvent } from 'react'
import { moveId } from './reorderOrder'

interface Options {
  order: string[]
  onChange: (ids: string[]) => void
  labelOf: (id: string) => string
}

/**
 * Keyboard model for a vertical reorder list, matching pointer drag:
 * Space/Enter lifts, Arrow keys move, Home/End jump, Space drops, Escape
 * restores the order from the moment of lift. Every step is announced.
 */
export function useReorderKeys({ order, onChange, labelOf }: Options) {
  const [lifted, setLifted] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const start = useRef<string[]>([])

  const onKeyDown = (id: string) => (event: KeyboardEvent<HTMLElement>) => {
    const index = order.indexOf(id)
    if (index < 0) return
    const key = event.key

    if (lifted !== id) {
      if (key !== ' ' && key !== 'Enter') return
      event.preventDefault()
      start.current = order
      setLifted(id)
      setMessage(
        `${labelOf(id)} picked up. Position ${index + 1} of ${order.length}. ` +
          'Use Up and Down to move, Space to drop, Escape to cancel.'
      )
      return
    }

    if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'Home' || key === 'End') {
      event.preventDefault()
      const to =
        key === 'Home'
          ? 0
          : key === 'End'
            ? order.length - 1
            : index + (key === 'ArrowUp' ? -1 : 1)
      if (to === index) return
      onChange(moveId(order, id, to))
      setMessage(`${labelOf(id)} moved to position ${to + 1} of ${order.length}.`)
      return
    }

    if (key === ' ' || key === 'Enter') {
      event.preventDefault()
      setLifted(null)
      setMessage(`${labelOf(id)} dropped at position ${index + 1} of ${order.length}.`)
      return
    }

    if (key === 'Escape') {
      event.preventDefault()
      onChange(start.current)
      setLifted(null)
      setMessage('Reorder cancelled. Original order restored.')
    }
  }

  return { lifted, message, setMessage, onKeyDown }
}
