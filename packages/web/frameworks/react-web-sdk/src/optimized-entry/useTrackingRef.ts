import { useMemo, type RefCallback } from 'react'
import type { OptimizationSdk } from '../context/OptimizationContext'
import { useOptimizationContext } from '../hooks/useOptimization'

/**
 * Callback ref that registers an element for manual entry interaction tracking.
 *
 * @public
 */
export type OptimizedEntryTrackingRef = RefCallback<Element>

export interface TrackingRefParams {
  readonly clickable: boolean | undefined
  readonly entryId: string
  readonly isEnabled: boolean
  readonly optimizationContextId: string | undefined
  readonly optimizationId: string | undefined
  readonly sdk: OptimizationSdk | undefined
  readonly sticky: boolean | undefined
  readonly trackClicks: boolean | undefined
  readonly trackHovers: boolean | undefined
  readonly trackViews: boolean | undefined
  readonly variantIndex: number | undefined
}

const NOOP_TRACKING_REF: OptimizedEntryTrackingRef = () => undefined

/**
 * Build a callback ref that tracks the element it is attached to through the Web SDK's manual
 * `tracking.enableElement` API, without any `data-ctfl-*` attributes.
 *
 * @remarks
 * Manual registration is independent of automatic tracking settings, so views, clicks, and hovers
 * are each tracked unless explicitly set to `false`. The ref is a no-op unless `isEnabled` is
 * `true`. A new ref is created when the entry metadata or tracking options change, so React
 * detaches the previous registration before attaching the new one.
 *
 * @internal
 */
export function useTrackingRef({
  clickable,
  entryId,
  isEnabled,
  optimizationContextId,
  optimizationId,
  sdk,
  sticky,
  trackClicks,
  trackHovers,
  trackViews,
  variantIndex,
}: TrackingRefParams): OptimizedEntryTrackingRef {
  return useMemo(() => {
    if (!isEnabled || sdk === undefined) return NOOP_TRACKING_REF

    const { tracking } = sdk
    const data = { entryId, optimizationContextId, optimizationId, sticky, variantIndex }
    let detach: (() => void) | undefined = undefined
    const cleanup = (): void => {
      detach?.()
      detach = undefined
    }

    return (element) => {
      // React 18 detaches with `ref(null)`; React 19 calls the returned cleanup instead.
      cleanup()
      if (element === null) return undefined

      if (trackViews !== false) tracking.enableElement('views', element, { data })
      if (trackClicks !== false) tracking.enableElement('clicks', element, { data, clickable })
      if (trackHovers !== false) tracking.enableElement('hovers', element, { data })

      detach = () => {
        tracking.clearElement('views', element)
        tracking.clearElement('clicks', element)
        tracking.clearElement('hovers', element)
      }

      return cleanup
    }
  }, [
    clickable,
    entryId,
    isEnabled,
    optimizationContextId,
    optimizationId,
    sdk,
    sticky,
    trackClicks,
    trackHovers,
    trackViews,
    variantIndex,
  ])
}

/** Snapshot fields needed to describe the tracked entry. */
interface TrackedEntrySnapshot {
  readonly metadata: {
    readonly entryId: string
    readonly optimizationContextId: string | undefined
  }
  readonly selectedOptimization:
    | {
        readonly experienceId?: string
        readonly sticky?: boolean
        readonly variantIndex?: number
      }
    | undefined
}

interface SnapshotTrackingRefParams {
  readonly clickable: boolean | undefined
  readonly isEnabled: boolean
  readonly snapshot: TrackedEntrySnapshot
  readonly trackClicks: boolean | undefined
  readonly trackHovers: boolean | undefined
  readonly trackViews: boolean | undefined
}

/**
 * Build the tracking ref for an optimized-entry snapshot using the SDK from context.
 *
 * @internal
 */
export function useSnapshotTrackingRef({
  snapshot: { metadata, selectedOptimization },
  ...options
}: SnapshotTrackingRefParams): OptimizedEntryTrackingRef {
  const { sdk } = useOptimizationContext()

  return useTrackingRef({
    ...options,
    entryId: metadata.entryId,
    optimizationContextId: metadata.optimizationContextId,
    optimizationId: selectedOptimization?.experienceId,
    sdk,
    sticky: selectedOptimization?.sticky,
    // Matches the `data-ctfl-variant-index` attribute, which defaults to the baseline index.
    variantIndex: selectedOptimization?.variantIndex ?? 0,
  })
}
