import { resolveOptimizedEntryNestingState } from '@contentful/optimization-web/presentation'
import { createContext, useContext, useEffect, useMemo, useRef } from 'react'
import { createScopedLogger } from '../logger'
import type { WrapperElement } from './optimizedEntryUtils'
import { isVoidWrapperElement } from './optimizedEntryUtils'

const logger = createScopedLogger('React:OptimizedEntry')

/** Baseline entry IDs of the enclosing `OptimizedEntry` components, used to block duplicates. */
export const OptimizedEntryNestingContext = createContext<ReadonlySet<string> | null>(null)

export const DEFAULT_WRAPPER_ELEMENT: WrapperElement = 'div'

/**
 * Fall back to `div` when an untyped caller passes a void element, which React cannot render with
 * children. This warns in every environment so the misuse is visible if it reaches production.
 */
export function useSafeWrapperElement(requested: WrapperElement): WrapperElement {
  const isVoid = isVoidWrapperElement(requested)
  const warnedWrapper = useRef<string | undefined>(undefined)

  useEffect(() => {
    if (!isVoid || warnedWrapper.current === requested) {
      return
    }

    logger.warn(
      `[OptimizedEntry] The "as" prop cannot be the void element "${requested}" because void elements cannot have children. Falling back to "${DEFAULT_WRAPPER_ELEMENT}".`,
    )
    warnedWrapper.current = requested
  }, [isVoid, requested])

  return isVoid ? DEFAULT_WRAPPER_ELEMENT : requested
}

export function useDuplicateBaselineGuard(baselineEntryId: string): {
  currentAndAncestorBaselineIds: ReadonlySet<string>
  hasDuplicateBaselineAncestor: boolean
} {
  const ancestorBaselineIds = useContext(OptimizedEntryNestingContext)
  const warnedDuplicateBaselineId = useRef(false)
  const { currentAndAncestorBaselineIds, hasDuplicateBaselineAncestor } = useMemo(
    () => resolveOptimizedEntryNestingState(baselineEntryId, ancestorBaselineIds),
    [ancestorBaselineIds, baselineEntryId],
  )

  useEffect(() => {
    if (!hasDuplicateBaselineAncestor || warnedDuplicateBaselineId.current) {
      return
    }

    if (process.env.NODE_ENV !== 'production') {
      logger.warn(
        `[OptimizedEntry] Nested component with baseline entry ID "${baselineEntryId}" is blocked.`,
      )
    }

    warnedDuplicateBaselineId.current = true
  }, [baselineEntryId, hasDuplicateBaselineAncestor])

  return { currentAndAncestorBaselineIds, hasDuplicateBaselineAncestor }
}
