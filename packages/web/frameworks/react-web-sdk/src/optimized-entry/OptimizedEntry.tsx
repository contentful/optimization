import type {
  ContentfulEntryQuery,
  ManagedEntryDescriptor,
  OptimizedEntryMetadata,
} from '@contentful/optimization-web/core-sdk'
import {
  createOptimizedEntryLoadingEntry,
  type OptimizedEntryTrackingAttributes,
} from '@contentful/optimization-web/presentation'
import type { ChainModifiers, Entry, EntrySkeletonType, LocaleCode } from 'contentful'
import { createElement, useEffect, useMemo, type JSX, type ReactNode } from 'react'
import { useOptimization } from '../hooks/useOptimization'
import {
  DEFAULT_WRAPPER_ELEMENT,
  OptimizedEntryNestingContext,
  useDuplicateBaselineGuard,
} from './optimizedEntryGuards'
import {
  resolveChildren,
  resolveErrorFallback,
  resolveLoadingFallback,
  resolveLoadingLayoutTarget,
  resolveLoadingLayoutTargetStyle,
  resolveWrapperAttributes,
  type ErrorFallback,
  type LoadingFallback,
  type LoadingLayoutTarget,
  type OptimizedEntryChildren,
  type OptimizedEntryRenderContext as OptimizedEntryRenderContextType,
  type RenderProp,
  type WrapperElement,
  type WrapperProps,
} from './optimizedEntryUtils'
import {
  useManagedBaselineEntry,
  useOptimizedEntrySnapshot,
  type UseOptimizedEntryParams,
} from './useOptimizedEntry'
import { useTrackingRef } from './useTrackingRef'

export type OptimizedEntryLoadingFallback = LoadingFallback
export type OptimizedEntryErrorFallback = ErrorFallback
export type OptimizedEntryRenderContext<
  S extends EntrySkeletonType = EntrySkeletonType,
  M extends ChainModifiers = ChainModifiers,
  L extends LocaleCode = LocaleCode,
> = OptimizedEntryRenderContextType<S, M, L>
export type OptimizedEntryWrapperElement = WrapperElement
export type OptimizedEntryWrapperProps = WrapperProps
export type OptimizedEntryRenderProp<
  S extends EntrySkeletonType = EntrySkeletonType,
  M extends ChainModifiers = ChainModifiers,
  L extends LocaleCode = LocaleCode,
> = RenderProp<S, M, L>

/**
 * Props for the {@link OptimizedEntry} component.
 *
 * @public
 */
interface OptimizedEntrySharedProps<
  S extends EntrySkeletonType,
  M extends ChainModifiers,
  L extends LocaleCode,
> {
  /**
   * Render prop that receives the resolved variant entry and metadata when resolved.
   */
  children: OptimizedEntryChildren<S, M, L>
  /**
   * Whether this component reacts to optimization state changes in real time.
   * When `undefined`, inherits from the `liveUpdates` prop on {@link OptimizationRoot}.
   */
  liveUpdates?: boolean
  /**
   * Wrapper element used to mount tracking attributes. Accepts any intrinsic HTML or SVG element
   * name that can have children, such as `section` or `li`. Void elements such as `img` or `input`
   * are rejected by the type. For hosts that reject the loading `div` or `span`, such as `ul`,
   * `table`, or `select`, set `loadingAs`.
   * Pair semantic or structural elements such as `li`, `ul`, `nav`, table parts, or headings with
   * `displayContents={false}` so they keep their default display and semantics.
   * Defaults to `div`.
   *
   * Pass `false` to render no wrapper element. The render prop then receives
   * `trackingAttributes`, which you spread onto the element that should be tracked. Without a
   * wrapper there is no element to hide while loading, so the baseline is withheld until the
   * baseline reveal timeout elapses and only `loadingFallback` renders before then. An empty
   * variant renders nothing and is not tracked. `displayContents` and `testId` have no effect.
   */
  as?: OptimizedEntryWrapperElement | false
  /**
   * Element that hides the content while loading, the loading counterpart of `as`. When omitted,
   * a `span` is used inside inline and phrasing-only wrappers and a `div` otherwise. Pass an
   * element name that is valid inside `as`, such as `li` inside `ul`, or `false` to render no
   * nested element and hide the wrapper itself.
   */
  loadingAs?: OptimizedEntryWrapperElement | false
  /**
   * Whether the wrapper is rendered with `display: contents` so it adds no layout box.
   * Set to `false` to leave the wrapper's display to your own styles, for example when the wrapper
   * must be a real box or a semantic element that should keep its default layout, such as
   * when `as` is `li`, `ul`, `nav`, a table part, or a heading.
   * Defaults to `true`.
   */
  displayContents?: boolean
  /**
   * Attributes passed through to the wrapper element, such as `className`, `id`, `style`, `aria-*`,
   * and `data-*` attributes. They apply while loading, on error fallback, and when resolved.
   * A `style` is merged after `display: contents`, so it can override `display`; the loading
   * `visibility: hidden` always wins. `data-ctfl-*` attributes are reserved for tracking. Has no effect
   * when `as` is `false`.
   */
  wrapperProps?: OptimizedEntryWrapperProps
  /**
   * Optional test id prop.
   */
  testId?: string
  /**
   * Optional data-testid prop.
   */
  'data-testid'?: string
  /**
   * Optional fallback rendered while optimization state is unresolved.
   */
  loadingFallback?: OptimizedEntryLoadingFallback
  /**
   * Optional fallback rendered when SDK-managed entry fetching fails.
   */
  errorFallback?: OptimizedEntryErrorFallback
  /**
   * Callback invoked when SDK-managed entry fetching fails.
   */
  onEntryError?: (error: Error) => void
  /**
   * Callback invoked when a resolved entry is rendered with tracking attributes ready.
   */
  onEntryResolved?: (metadata: OptimizedEntryMetadata<S, M, L>) => void
  /**
   * Marks the optimized entry wrapper as a click target for entry click tracking.
   */
  clickable?: boolean
  /**
   * Per-component override for click tracking.
   */
  trackClicks?: boolean
  /**
   * Per-component override for hover tracking.
   */
  trackHovers?: boolean
  /**
   * Per-component override for view tracking.
   */
  trackViews?: boolean
}

export type OptimizedEntryBaselineProps<
  S extends EntrySkeletonType = EntrySkeletonType,
  M extends ChainModifiers = ChainModifiers,
  L extends LocaleCode = LocaleCode,
> = OptimizedEntrySharedProps<S, M, L> & {
  /**
   * The baseline Contentful entry fetched with `include: 10`.
   * Must include `nt_experiences` field with linked optimization data.
   */
  baselineEntry: Entry<S, M, L>
  entryId?: never
  entryQuery?: never
  managedEntry?: never
}

export type OptimizedEntryManagedProps<
  S extends EntrySkeletonType = EntrySkeletonType,
  L extends LocaleCode = LocaleCode,
> = OptimizedEntrySharedProps<S, undefined, L> &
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

/**
 * Props for the {@link OptimizedEntry} component.
 *
 * @public
 */
export type OptimizedEntryProps<
  S extends EntrySkeletonType = EntrySkeletonType,
  M extends ChainModifiers = ChainModifiers,
  L extends LocaleCode = LocaleCode,
> = OptimizedEntryBaselineProps<S, M, L> | OptimizedEntryManagedProps<S, L>

type OptimizedEntrySourceProps =
  | {
      readonly baselineEntry: Entry
      readonly entryId?: never
      readonly entryQuery?: never
      readonly managedEntry?: never
    }
  | {
      readonly baselineEntry?: never
      readonly entryId: string
      readonly entryQuery?: ContentfulEntryQuery
      readonly managedEntry?: never
    }
  | {
      readonly baselineEntry?: never
      readonly entryId?: never
      readonly entryQuery?: never
      readonly managedEntry: Exclude<ManagedEntryDescriptor, string>
    }

type OptimizedEntryImplementationProps = OptimizedEntrySharedProps<
  EntrySkeletonType,
  ChainModifiers,
  LocaleCode
> &
  OptimizedEntrySourceProps

function toImplementationProps(props: OptimizedEntryProps): OptimizedEntryImplementationProps
function toImplementationProps(
  props: OptimizedEntryProps | OptimizedEntryImplementationProps,
): OptimizedEntryProps | OptimizedEntryImplementationProps {
  return props
}

function hasBaselineEntry(
  entryProps: OptimizedEntrySourceProps,
): entryProps is Extract<OptimizedEntrySourceProps, { baselineEntry: Entry }> {
  return entryProps.baselineEntry !== undefined
}

function resolveEntrySource(
  entryProps: OptimizedEntrySourceProps,
  liveUpdates: boolean | undefined,
  onEntryError: ((error: Error) => void) | undefined,
): { readonly entryId: string | undefined; readonly managedEntryParams: UseOptimizedEntryParams } {
  if (hasBaselineEntry(entryProps)) {
    return {
      entryId: undefined,
      managedEntryParams: { baselineEntry: entryProps.baselineEntry, liveUpdates, onEntryError },
    }
  }

  return {
    entryId: entryProps.entryId ?? entryProps.managedEntry.entryId,
    managedEntryParams: {
      ...entryProps,
      liveUpdates,
      onEntryError,
    },
  }
}

interface OptimizedEntryFrameProps {
  readonly children: ReactNode
  readonly currentAndAncestorBaselineIds: ReadonlySet<string>
  readonly displayContents: boolean
  readonly hostAttributes?: Record<string, string | number | boolean | undefined>
  /** When set, the wrapper itself is the loading layout target and receives this visibility. */
  readonly loadingVisibility?: 'hidden' | 'visible'
  readonly wrapperProps?: WrapperProps
  /** When `undefined`, no element is rendered and only the nesting context wraps the children. */
  readonly Wrapper: WrapperElement | undefined
}

function OptimizedEntryFrame({
  children,
  currentAndAncestorBaselineIds,
  displayContents,
  hostAttributes,
  loadingVisibility,
  wrapperProps,
  Wrapper,
}: OptimizedEntryFrameProps): JSX.Element {
  if (Wrapper === undefined) {
    return (
      <OptimizedEntryNestingContext.Provider value={currentAndAncestorBaselineIds}>
        {children}
      </OptimizedEntryNestingContext.Provider>
    )
  }

  return (
    <OptimizedEntryNestingContext.Provider value={currentAndAncestorBaselineIds}>
      {createElement(
        Wrapper,
        {
          ...resolveWrapperAttributes({
            displayContents,
            loadingVisibility,
            wrapperProps,
          }),
          ...hostAttributes,
        },
        children,
      )}
    </OptimizedEntryNestingContext.Provider>
  )
}

interface LoadingFrameOptions {
  readonly content: ReactNode
  readonly frameProps: Omit<OptimizedEntryFrameProps, 'children'>
  readonly isHidden: boolean
  readonly loadingTarget: LoadingLayoutTarget | undefined
}

function renderLoadingFrame({
  content,
  frameProps,
  isHidden,
  loadingTarget,
}: LoadingFrameOptions): JSX.Element {
  if (loadingTarget === undefined) {
    return (
      <OptimizedEntryFrame {...frameProps} loadingVisibility={isHidden ? 'hidden' : 'visible'}>
        {content}
      </OptimizedEntryFrame>
    )
  }

  return (
    <OptimizedEntryFrame {...frameProps}>
      {createElement(
        loadingTarget.element,
        {
          'data-ctfl-loading-layout-target': 'true',
          style: resolveLoadingLayoutTargetStyle(loadingTarget.display, isHidden),
        },
        content,
      )}
    </OptimizedEntryFrame>
  )
}

function renderErrorFallback(
  errorFallback: OptimizedEntryErrorFallback | undefined,
  error: Error,
  frameProps: Omit<OptimizedEntryFrameProps, 'children'>,
): JSX.Element | null {
  const errorContent = resolveErrorFallback(errorFallback, error)

  if (errorContent === undefined) {
    return null
  }

  return <OptimizedEntryFrame {...frameProps}>{errorContent}</OptimizedEntryFrame>
}

interface OptimizedEntryBodyProps {
  readonly Wrapper: OptimizedEntryWrapperElement | undefined
  readonly baselineEntry: Entry
  readonly children: OptimizedEntryChildren
  readonly currentAndAncestorBaselineIds: ReadonlySet<string>
  readonly displayContents: boolean
  readonly error: Error | undefined
  readonly errorFallback: OptimizedEntryErrorFallback | undefined
  readonly hasCustomLoadingFallback: boolean
  readonly hasDuplicateBaselineAncestor: boolean
  readonly loadingFallback: OptimizedEntryLoadingFallback | undefined
  readonly managedEntry: Entry | undefined
  readonly renderContext: OptimizedEntryRenderContext
  readonly snapshot: ReturnType<typeof useOptimizedEntrySnapshot>
  readonly loadingTarget: LoadingLayoutTarget | undefined
  readonly wrapperProps: WrapperProps | undefined
}

function renderOptimizedEntryBody({
  Wrapper,
  baselineEntry,
  children,
  currentAndAncestorBaselineIds,
  displayContents,
  error,
  errorFallback,
  hasCustomLoadingFallback,
  hasDuplicateBaselineAncestor,
  loadingFallback,
  managedEntry,
  renderContext,
  loadingTarget,
  snapshot,
  wrapperProps,
}: OptimizedEntryBodyProps): JSX.Element | null {
  if (hasDuplicateBaselineAncestor) {
    return null
  }

  const frameProps = {
    currentAndAncestorBaselineIds,
    displayContents,
    wrapperProps,
    Wrapper,
  }

  if (error) {
    return renderErrorFallback(errorFallback, error, frameProps)
  }

  const resolvedLoadingFallback = hasCustomLoadingFallback
    ? resolveLoadingFallback(loadingFallback)
    : undefined

  if (!managedEntry) {
    return renderLoadingFrame({
      content: resolvedLoadingFallback,
      frameProps,
      isHidden: false,
      loadingTarget,
    })
  }

  const { entry, hostAttributes, isEmptyVariant, loadingPresentation } = snapshot
  const { hideLoadingLayoutTarget, shouldRenderBaselineWhileLoading, showLoadingFallback } =
    loadingPresentation
  // Without a wrapper there is no element to hide, so a baseline that would be hidden is withheld.
  const canShowBaselineWhileLoading =
    shouldRenderBaselineWhileLoading && (Wrapper !== undefined || !hideLoadingLayoutTarget)
  const loadingContent = canShowBaselineWhileLoading
    ? resolveChildren(children, baselineEntry, renderContext)
    : resolvedLoadingFallback

  if (showLoadingFallback) {
    return renderLoadingFrame({
      content: loadingContent,
      frameProps,
      isHidden: hideLoadingLayoutTarget,
      loadingTarget,
    })
  }

  return (
    <OptimizedEntryFrame {...frameProps} hostAttributes={hostAttributes}>
      {isEmptyVariant ? null : resolveChildren(children, entry, renderContext)}
    </OptimizedEntryFrame>
  )
}

const NO_TRACKING_ATTRIBUTES: OptimizedEntryTrackingAttributes = Object.freeze({})

function shouldNotifyEntryResolved(
  managedEntry: Entry | undefined,
  hasDuplicateBaselineAncestor: boolean,
  isResolved: boolean,
): boolean {
  return managedEntry !== undefined && !hasDuplicateBaselineAncestor && isResolved
}

export function OptimizedEntry<
  S extends EntrySkeletonType = EntrySkeletonType,
  M extends ChainModifiers = ChainModifiers,
  L extends LocaleCode = LocaleCode,
>(props: OptimizedEntryBaselineProps<S, M, L>): JSX.Element | null
export function OptimizedEntry<
  S extends EntrySkeletonType = EntrySkeletonType,
  L extends LocaleCode = LocaleCode,
>(props: OptimizedEntryManagedProps<S, L>): JSX.Element | null
export function OptimizedEntry(props: OptimizedEntryProps): JSX.Element | null
export function OptimizedEntry(props: OptimizedEntryProps): JSX.Element | null {
  const {
    children,
    liveUpdates,
    as: requestedWrapper = DEFAULT_WRAPPER_ELEMENT,
    displayContents = true,
    loadingAs,
    testId,
    'data-testid': dataTestIdProp,
    wrapperProps: wrapperPropsProp,
    loadingFallback,
    errorFallback,
    onEntryError,
    onEntryResolved,
    clickable,
    trackClicks,
    trackHovers,
    trackViews,
    ...entryProps
  } = toImplementationProps(props)
  const as = requestedWrapper === false ? undefined : requestedWrapper
  const sdk = useOptimization()
  const { entryId, managedEntryParams } = resolveEntrySource(entryProps, liveUpdates, onEntryError)
  const managedEntry = useManagedBaselineEntry(managedEntryParams)
  const loadingEntry = useMemo(
    () => createOptimizedEntryLoadingEntry(entryId ?? 'contentful-entry'),
    [entryId],
  )
  const baselineEntry = managedEntry.entry ?? loadingEntry
  const {
    sys: { id: baselineEntryId },
  } = baselineEntry
  const { currentAndAncestorBaselineIds, hasDuplicateBaselineAncestor } =
    useDuplicateBaselineGuard(baselineEntryId)
  const hasCustomLoadingFallback = loadingFallback !== undefined
  const loadingTarget = resolveLoadingLayoutTarget(as, loadingAs)
  const snapshot = useOptimizedEntrySnapshot({
    baselineEntry,
    clickable,
    hasCustomLoadingFallback,
    liveUpdates,
    targetDisplay: loadingTarget?.display,
    trackClicks,
    trackHovers,
    trackViews,
  })
  const { metadata } = snapshot
  // Without a wrapper the consumer's element is the tracking target; with one, the wrapper is.
  const trackingRef = useTrackingRef({
    clickable,
    isEnabled:
      as === undefined && shouldNotifyEntryResolved(managedEntry.entry, false, snapshot.isResolved),
    snapshot,
    trackClicks,
    trackHovers,
    trackViews,
  })
  const renderContext = useMemo<OptimizedEntryRenderContext>(
    () => ({
      ...metadata,
      getMergeTagValue: (embeddedEntryNodeTarget, profile) =>
        sdk.getMergeTagValue(embeddedEntryNodeTarget, profile),
      trackingAttributes: as === undefined ? snapshot.hostAttributes : NO_TRACKING_ATTRIBUTES,
      trackingRef,
    }),
    [as, metadata, sdk, snapshot.hostAttributes, trackingRef],
  )

  useEffect(() => {
    if (
      shouldNotifyEntryResolved(
        managedEntry.entry,
        hasDuplicateBaselineAncestor,
        snapshot.isResolved,
      )
    ) {
      onEntryResolved?.(metadata)
    }
  }, [
    hasDuplicateBaselineAncestor,
    managedEntry.entry,
    metadata,
    onEntryResolved,
    snapshot.isResolved,
  ])

  return renderOptimizedEntryBody({
    Wrapper: as,
    baselineEntry,
    children,
    currentAndAncestorBaselineIds,
    displayContents,
    error: managedEntry.error,
    errorFallback,
    hasCustomLoadingFallback,
    hasDuplicateBaselineAncestor,
    loadingFallback,
    managedEntry: managedEntry.entry,
    renderContext,
    loadingTarget,
    snapshot,
    wrapperProps: { 'data-testid': dataTestIdProp ?? testId, ...wrapperPropsProp },
  })
}

export default OptimizedEntry
