import { resolveOptimizedEntryNestingState } from '@contentful/optimization-web/presentation'
import { createContext, useContext, useEffect, useMemo, useRef } from 'react'
import { createScopedLogger } from '../logger'
import type { WrapperElement } from './optimizedEntryUtils'

const logger = createScopedLogger('React:OptimizedEntry')

/** Baseline entry IDs of the enclosing `OptimizedEntry` components, used to block duplicates. */
export const OptimizedEntryNestingContext = createContext<ReadonlySet<string> | null>(null)

export const DEFAULT_WRAPPER_ELEMENT: WrapperElement = 'div'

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
