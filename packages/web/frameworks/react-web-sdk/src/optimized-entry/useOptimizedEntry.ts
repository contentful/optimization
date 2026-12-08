import type { SelectedOptimizationArray } from '@contentful/optimization-web/api-schemas'
import type {
  ContentfulEntryQuery,
  EntryFor,
  ManagedEntryDescriptor,
  ResolvedData,
} from '@contentful/optimization-web/core-sdk'
import {
  createOptimizedEntryLoadingEntry,
  getOptimizedEntrySourceKey,
  OptimizedEntryController,
  OptimizedEntrySourceController,
  type OptimizedEntryMetadata,
  type OptimizedEntrySdk,
  type OptimizedEntrySnapshot,
  type OptimizedEntrySourceSnapshot,
  type OptimizedEntryTrackingAttributes,
} from '@contentful/optimization-web/presentation'
import type { ChainModifiers, Entry, EntrySkeletonType, LocaleCode } from 'contentful'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useBeforeInitialPageReady } from '../context/BeforeInitialPageContext'
import { useOptimizationHydrationMode } from '../context/OptimizationHydrationContext'
import { useLiveUpdates } from '../hooks/useLiveUpdates'
import { useOptimizationContext } from '../hooks/useOptimization'
import { useSnapshotTrackingRef, type OptimizedEntryTrackingRef } from './useTrackingRef'

interface UseOptimizedEntrySharedParams {
  /** Per-entry live-update override. */
  liveUpdates?: boolean
  /** Callback invoked when SDK-managed entry fetching fails. */
  onEntryError?: (error: Error) => void
  /** Marks the element that receives `trackingAttributes` as a click target. */
  clickable?: boolean
  /** Per-entry click tracking override applied through `trackingAttributes`. */
  trackClicks?: boolean
  /** Per-entry hover tracking override applied through `trackingAttributes`. */
  trackHovers?: boolean
  /** Per-entry view tracking override applied through `trackingAttributes`. */
  trackViews?: boolean
}

export type UseOptimizedEntryBaselineParams<
  S extends EntrySkeletonType = EntrySkeletonType,
  M extends ChainModifiers = ChainModifiers,
  L extends LocaleCode = LocaleCode,
> = UseOptimizedEntrySharedParams & {
  /** Baseline Contentful entry fetched by the application. */
  baselineEntry: Entry<S, M, L>
  entryId?: never
  entryQuery?: never
  managedEntry?: never
}

export type UseOptimizedEntryManagedParams = UseOptimizedEntrySharedParams &
  (
    | {
        baselineEntry?: never
        /** Contentful entry ID fetched through the SDK-managed Contentful client. */
        entryId: string
        /** Per-call Contentful `getEntry()` query overrides. */
        entryQuery?: ContentfulEntryQuery
        managedEntry?: never
      }
    | {
        baselineEntry?: never
        entryId?: never
        entryQuery?: never
        /** Managed Contentful entry descriptor fetched through the SDK-managed client. */
        managedEntry: Exclude<ManagedEntryDescriptor, string>
      }
  )

export type UseOptimizedEntryParams =
  | UseOptimizedEntryBaselineParams
  | UseOptimizedEntryManagedParams

interface UseManagedBaselineEntryResult<TEntry extends Entry = Entry> {
  readonly entry: TEntry | undefined
  readonly error: Error | undefined
  readonly isLoading: boolean
}

type OptimizedEntryMetadataFor<TEntry extends Entry> = Omit<
  OptimizedEntryMetadata,
  'baselineEntry' | 'entry' | 'resolvedData'
> & {
  readonly baselineEntry: TEntry
  readonly entry: TEntry
  readonly resolvedData: Omit<ResolvedData<EntrySkeletonType>, 'entry'> & {
    readonly entry: TEntry
  }
}

export interface UseOptimizedEntryResult<TEntry extends Entry | undefined = Entry | undefined> {
  /** Whether SDK state says optimized content can be selected. */
  canOptimize: boolean
  /** Baseline entry used for resolution, or `undefined` while managed fetching is unresolved. */
  baselineEntry: TEntry
  /** Entry that should be rendered for the current hook state. */
  entry: TEntry
  /** Error from SDK-managed entry fetching, when one occurred. */
  error: Error | undefined
  /** Whether the optimized entry is still waiting for content or optimization state. */
  isLoading: boolean
  /** Whether the client presentation layer is ready to reveal rendered content. */
  isPresentationReady: boolean
  /** Whether the current entry has been resolved and metadata can be consumed. */
  isResolved: boolean
  /**
   * Whether the resolved variant deliberately renders no visible content.
   *
   * @remarks
   * Render nothing for the entry when this is `true`. Tracking attributes are still provided so an
   * element you keep in the DOM remains the tracking target.
   */
  isEmptyVariant: boolean
  /**
   * `data-ctfl-*` attributes to spread onto the element that should be tracked.
   *
   * @remarks
   * Empty until the entry is resolved, matching the attributes `OptimizedEntry` applies to its
   * wrapper. Spread them onto a DOM element, or onto a component that forwards `data-*` props to
   * one. Unlike `OptimizedEntry`, the hook does not block a nested entry that shares a baseline
   * entry ID; each element carrying the attributes is tracked as a separate target.
   */
  trackingAttributes: OptimizedEntryTrackingAttributes
  /**
   * Callback ref that tracks the element it is attached to without any `data-ctfl-*` attributes.
   *
   * @remarks
   * Attach it to the element that should be tracked, such as `<article ref={trackingRef}>`, or to
   * a component that forwards `ref` to one. It registers the element through the Web SDK's manual
   * `tracking.enableElement` API once the entry is resolved and removes the registration on
   * unmount or when the entry changes. Manual tracking is independent of automatic tracking
   * settings, so views, clicks, and hovers are each tracked unless `trackViews`, `trackClicks`, or
   * `trackHovers` is `false`. Use either this or `trackingAttributes` for an element, not both.
   */
  trackingRef: OptimizedEntryTrackingRef
  /** Baseline, resolved-entry, and optimization metadata for render surfaces. */
  metadata: OptimizedEntryMetadataFor<Exclude<TEntry, undefined>> | undefined
  /** Full resolved entry data returned by the SDK resolver. */
  resolvedData: OptimizedEntryMetadataFor<Exclude<TEntry, undefined>>['resolvedData']
  /** Selected optimization that resolved the current entry, when one applied. */
  selectedOptimization: ResolvedData<EntrySkeletonType>['selectedOptimization']
  /** Selected optimization array used for this hook state. */
  selectedOptimizations: SelectedOptimizationArray | undefined
}

export interface UseOptimizedEntrySnapshotParams<
  S extends EntrySkeletonType = EntrySkeletonType,
  M extends ChainModifiers = ChainModifiers,
  L extends LocaleCode = LocaleCode,
> {
  baselineEntry: EntryFor<S, M, L>
  clickable?: boolean
  hasCustomLoadingFallback?: boolean
  liveUpdates?: boolean
  targetDisplay?: 'block' | 'inline'
  trackClicks?: boolean
  trackHovers?: boolean
  trackViews?: boolean
}

export function useManagedBaselineEntry<
  S extends EntrySkeletonType,
  M extends ChainModifiers,
  L extends LocaleCode,
>(params: UseOptimizedEntryBaselineParams<S, M, L>): UseManagedBaselineEntryResult<Entry<S, M, L>>
export function useManagedBaselineEntry<
  S extends EntrySkeletonType = EntrySkeletonType,
  L extends LocaleCode = LocaleCode,
>(params: UseOptimizedEntryManagedParams): UseManagedBaselineEntryResult<Entry<S, undefined, L>>
export function useManagedBaselineEntry(
  params: UseOptimizedEntryParams,
): UseManagedBaselineEntryResult
export function useManagedBaselineEntry({
  baselineEntry,
  entryId,
  entryQuery,
  managedEntry,
  onEntryError,
}: UseOptimizedEntryParams): UseManagedBaselineEntryResult {
  const optimizationContext = useOptimizationContext()
  const { sdk, prefetchedManagedEntries } = optimizationContext
  const isSdkLive = optimizationContext.isLive ?? sdk !== undefined
  const entrySourceKey =
    entryId !== undefined
      ? getOptimizedEntrySourceKey(entryId, entryQuery)
      : managedEntry !== undefined
        ? getOptimizedEntrySourceKey(managedEntry)
        : undefined
  const handoffEntry =
    entrySourceKey === undefined ? undefined : prefetchedManagedEntries?.get(entrySourceKey)
  const effectiveBaselineEntry = baselineEntry ?? handoffEntry
  const [controller] = useState(() => new OptimizedEntrySourceController())
  const [snapshot, setSnapshot] = useState<OptimizedEntrySourceSnapshot>(() => {
    if (effectiveBaselineEntry !== undefined) {
      return { baselineEntry: effectiveBaselineEntry, isLoading: false }
    }

    return { entryId, isLoading: true }
  })
  const reportedErrorRef = useRef<Error | undefined>(undefined)

  useLayoutEffect(() => {
    controller.setSnapshotListener(setSnapshot)

    return () => {
      controller.setSnapshotListener(undefined)
      controller.disconnect()
    }
  }, [controller])

  useLayoutEffect(() => {
    controller.updateOptions({
      baselineEntry: effectiveBaselineEntry,
      entryId,
      entryQuery,
      managedEntry,
      sdk,
      isSdkStateReady: isSdkLive,
    })
  }, [
    controller,
    effectiveBaselineEntry,
    entryId,
    entryQuery,
    entrySourceKey,
    isSdkLive,
    managedEntry,
    sdk,
  ])

  useEffect(() => {
    const { error } = snapshot
    if (error === undefined) {
      reportedErrorRef.current = undefined
      return
    }

    if (reportedErrorRef.current === error) {
      return
    }

    reportedErrorRef.current = error
    onEntryError?.(error)
  }, [onEntryError, snapshot])

  if (effectiveBaselineEntry !== undefined) {
    return { entry: effectiveBaselineEntry, error: undefined, isLoading: false }
  }

  return {
    entry: snapshot.baselineEntry,
    error: snapshot.error,
    isLoading: snapshot.isLoading,
  }
}

/**
 * Return the low-level optimized-entry presentation snapshot for a baseline entry.
 *
 * Client controller state and owned-root before initial page readiness are adopted during layout so
 * loading, preserved content, and resolved commitments settle before the browser paints the current
 * presentation.
 *
 * @public
 */
export function useOptimizedEntrySnapshot<
  S extends EntrySkeletonType,
  M extends ChainModifiers,
  L extends LocaleCode,
>({
  baselineEntry,
  clickable,
  hasCustomLoadingFallback,
  liveUpdates,
  targetDisplay,
  trackClicks,
  trackHovers,
  trackViews,
}: UseOptimizedEntrySnapshotParams<S, M, L>): OptimizedEntrySnapshot<S, M, L> {
  const { sdk } = useOptimizationContext() as {
    readonly sdk?: OptimizedEntrySdk<S, M, L>
  }
  const hydration = useOptimizationHydrationMode()
  const isBeforeInitialPageReady = useBeforeInitialPageReady()
  const liveUpdatesContext = useLiveUpdates()
  const isSdkReady = sdk !== undefined
  const currentPresentationReady = isSdkReady && isBeforeInitialPageReady
  const [isPresentationReady, setIsPresentationReady] = useState(currentPresentationReady)

  const controllerOptions = useMemo(
    () => ({
      hydration,
      isPresentationReady,
      baselineEntry,
      entryLiveUpdatesEnabled: liveUpdates,
      rootLiveUpdatesEnabled: liveUpdatesContext.globalLiveUpdates,
      hasCustomLoadingFallback,
      isPreviewPanelOpen: liveUpdatesContext.previewPanelVisible,
      sdk,
      isSdkStateReady: isSdkReady,
      targetDisplay,
      clickable,
      trackClicks,
      trackHovers,
      trackViews,
    }),
    [
      isPresentationReady,
      baselineEntry,
      clickable,
      hasCustomLoadingFallback,
      hydration,
      isSdkReady,
      liveUpdates,
      liveUpdatesContext.globalLiveUpdates,
      liveUpdatesContext.previewPanelVisible,
      sdk,
      targetDisplay,
      trackClicks,
      trackHovers,
      trackViews,
    ],
  )
  const [controller] = useState(() => new OptimizedEntryController<S, M, L>(controllerOptions))
  const [snapshot, setSnapshot] = useState<OptimizedEntrySnapshot<S, M, L>>(() =>
    controller.getSnapshot(),
  )

  useLayoutEffect(() => {
    setIsPresentationReady(currentPresentationReady)
  }, [currentPresentationReady])

  useLayoutEffect(() => {
    controller.setSnapshotListener(setSnapshot)
    return () => {
      controller.setSnapshotListener(undefined)
    }
  }, [controller])

  useLayoutEffect(() => {
    controller.updateOptions(controllerOptions)
    controller.connect()

    return () => {
      controller.disconnect()
    }
  }, [controller, controllerOptions])

  return snapshot
}

function resolveOptimizedEntryIsLoading(params: {
  readonly hasEntry: boolean
  readonly managedEntryIsLoading: boolean
  readonly presentationIsLoading: boolean
}): boolean {
  return params.managedEntryIsLoading || (params.hasEntry && params.presentationIsLoading)
}

/**
 * Resolve a baseline entry and expose optimized-entry loading and metadata state.
 *
 * @public
 */
export function useOptimizedEntry<
  S extends EntrySkeletonType,
  M extends ChainModifiers = ChainModifiers,
  L extends LocaleCode = LocaleCode,
>(params: UseOptimizedEntryBaselineParams<S, M, L>): UseOptimizedEntryResult<EntryFor<S, M, L>>
export function useOptimizedEntry<
  S extends EntrySkeletonType = EntrySkeletonType,
  L extends LocaleCode = LocaleCode,
>(
  params: UseOptimizedEntryManagedParams,
): UseOptimizedEntryResult<EntryFor<S, undefined, L> | undefined>
export function useOptimizedEntry(params: UseOptimizedEntryParams): UseOptimizedEntryResult {
  const managedEntry = useManagedBaselineEntry(params)
  const loadingEntryId = (params as { readonly entryId?: string }).entryId ?? 'contentful-entry'
  const loadingEntry = useMemo(
    () => createOptimizedEntryLoadingEntry(loadingEntryId),
    [loadingEntryId],
  )
  const baselineEntry = managedEntry.entry ?? loadingEntry
  const snapshot = useOptimizedEntrySnapshot({
    baselineEntry,
    clickable: params.clickable,
    liveUpdates: params.liveUpdates,
    trackClicks: params.trackClicks,
    trackHovers: params.trackHovers,
    trackViews: params.trackViews,
  })
  const hasEntry = managedEntry.entry !== undefined
  const isPresentationReady = hasEntry && snapshot.isPresentationReady
  const trackingRef = useSnapshotTrackingRef({
    clickable: params.clickable,
    isEnabled: hasEntry && snapshot.isResolved,
    snapshot,
    trackClicks: params.trackClicks,
    trackHovers: params.trackHovers,
    trackViews: params.trackViews,
  })

  return {
    canOptimize: snapshot.canOptimize,
    baselineEntry: managedEntry.entry,
    entry: hasEntry ? snapshot.entry : undefined,
    error: managedEntry.error,
    isLoading: resolveOptimizedEntryIsLoading({
      hasEntry,
      managedEntryIsLoading: managedEntry.isLoading,
      presentationIsLoading: snapshot.isLoading,
    }),
    isPresentationReady,
    isResolved: hasEntry && snapshot.isResolved,
    isEmptyVariant: snapshot.isEmptyVariant,
    trackingAttributes: snapshot.hostAttributes,
    trackingRef,
    metadata: hasEntry ? snapshot.metadata : undefined,
    resolvedData: snapshot.resolvedData,
    selectedOptimization: hasEntry ? snapshot.selectedOptimization : undefined,
    selectedOptimizations: hasEntry ? snapshot.selectedOptimizations : undefined,
  }
}
