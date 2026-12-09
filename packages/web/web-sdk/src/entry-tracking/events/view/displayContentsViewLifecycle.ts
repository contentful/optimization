import { CAN_ADD_LISTENERS, HAS_MUTATION_OBSERVER } from '../../../constants'
import { derefElement, type ElementState } from './element-view-observer-support'

export const collectAffectedDisplayContentsStates = (
  records: readonly MutationRecord[],
  states: ReadonlySet<ElementState>,
): Set<ElementState> => {
  const affected = new Set<ElementState>()

  for (const record of records) {
    for (const state of states) {
      const element = derefElement(state)
      if (!element) continue

      if (record.target === element || element.contains(record.target)) {
        affected.add(state)
      }
    }
  }

  return affected
}

export const syncDisplayContentsMutationObserver = (
  current: MutationObserver | undefined,
  states: ReadonlySet<ElementState>,
  onRecords: (records: readonly MutationRecord[]) => void,
): MutationObserver | undefined => {
  if (!HAS_MUTATION_OBSERVER) return current

  current?.disconnect()

  if (states.size === 0) return undefined

  const observer =
    current ??
    new MutationObserver((records) => {
      onRecords(records)
    })

  for (const state of states) {
    const element = derefElement(state)
    if (!element) continue

    observer.observe(element, {
      attributeFilter: ['class', 'hidden', 'style'],
      attributes: true,
      childList: true,
      subtree: true,
    })
  }

  return observer
}

// Fallback cadence for geometry changes that raise no event, such as JS-driven animation or
// layout shifts caused by content outside the entry.
const VIRTUAL_POLL_INTERVAL_MS = 250

// Events that can change a virtual target's geometry without a scroll, resize, or tracked mutation.
const VIRTUAL_LAYOUT_EVENTS = ['transitionend', 'animationend', 'load'] as const

export const syncVirtualMeasurementListeners = (
  current: (() => void) | undefined,
  hasVirtualStates: boolean,
  schedule: () => void,
  cancel: () => void,
): (() => void) | undefined => {
  if (!CAN_ADD_LISTENERS) return current

  if (!hasVirtualStates) {
    current?.()
    cancel()
    return undefined
  }

  if (current) return current

  const { visualViewport } = window
  const pollId = setInterval(schedule, VIRTUAL_POLL_INTERVAL_MS)

  window.addEventListener('resize', schedule)
  document.addEventListener('scroll', schedule, true)
  VIRTUAL_LAYOUT_EVENTS.forEach((type) => {
    document.addEventListener(type, schedule, true)
  })
  visualViewport?.addEventListener('resize', schedule)
  visualViewport?.addEventListener('scroll', schedule)

  return (): void => {
    clearInterval(pollId)
    window.removeEventListener('resize', schedule)
    document.removeEventListener('scroll', schedule, true)
    VIRTUAL_LAYOUT_EVENTS.forEach((type) => {
      document.removeEventListener(type, schedule, true)
    })
    visualViewport?.removeEventListener('resize', schedule)
    visualViewport?.removeEventListener('scroll', schedule)
  }
}

/**
 * Re-resolve display:contents sources on viewport resize, since media queries can change which
 * descendants render without any DOM mutation the mutation observer would see.
 */
export const syncDisplayContentsResizeListener = (
  current: (() => void) | undefined,
  hasStates: boolean,
  onResize: () => void,
): (() => void) | undefined => {
  if (!CAN_ADD_LISTENERS) return current

  if (!hasStates) {
    current?.()
    return undefined
  }

  if (current) return current

  window.addEventListener('resize', onResize)

  return (): void => {
    window.removeEventListener('resize', onResize)
  }
}
