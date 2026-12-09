import {
  OPTIMIZED_ENTRY_HOST_DISPLAY,
  type OptimizedEntryLoadingTargetDisplay,
  type OptimizedEntryMetadata,
  type OptimizedEntryTrackingAttributes,
} from '@contentful/optimization-web/presentation'
import type { ChainModifiers, EntrySkeletonType, LocaleCode } from 'contentful'
import type { CSSProperties, HTMLAttributes, JSX, ReactNode } from 'react'
import type { OptimizationSdk } from '../context/OptimizationContext'
import type { OptimizedEntryTrackingRef } from './useTrackingRef'

export type LoadingFallback = ReactNode | (() => ReactNode)
export type ErrorFallback = ReactNode | ((error: Error) => ReactNode)
/**
 * HTML void elements. They cannot have children, so they cannot host optimized entry content.
 */
type VoidElement =
  | 'area'
  | 'base'
  | 'br'
  | 'col'
  | 'embed'
  | 'hr'
  | 'img'
  | 'input'
  | 'keygen'
  | 'link'
  | 'meta'
  | 'param'
  | 'source'
  | 'track'
  | 'wbr'
export type WrapperElement = Exclude<keyof JSX.IntrinsicElements, VoidElement>
/**
 * Attributes passed through to the wrapper element, such as `className`, `id`, `style`, `aria-*`,
 * and `data-*` attributes.
 *
 * @remarks
 * `data-ctfl-*` attributes are reserved for tracking; the SDK's own values override them.
 */
export type WrapperProps = Omit<
  HTMLAttributes<HTMLElement>,
  'children' | 'dangerouslySetInnerHTML'
> &
  Partial<Record<`data-${string}`, string | number | boolean | undefined>>

const CONTENTS_WRAPPER_STYLE = Object.freeze({ display: OPTIMIZED_ENTRY_HOST_DISPLAY })

interface WrapperAttributeOptions {
  readonly displayContents: boolean
  readonly loadingVisibility: 'hidden' | 'visible' | undefined
  readonly wrapperProps: WrapperProps | undefined
}

/**
 * Builds the wrapper element attributes: consumer `wrapperProps` with `style` merged as `display: contents`, then the consumer style, then the loading
 * `visibility: hidden`, which always wins.
 */
export function resolveWrapperAttributes({
  displayContents,
  loadingVisibility,
  wrapperProps,
}: WrapperAttributeOptions): Record<string, unknown> {
  const { style, ...passthroughProps } = wrapperProps ?? {}

  return {
    ...passthroughProps,
    style: {
      ...(displayContents ? CONTENTS_WRAPPER_STYLE : undefined),
      ...style,
      ...(loadingVisibility === 'hidden' ? { visibility: 'hidden' } : undefined),
    },
    'data-ctfl-loading-layout-target': loadingVisibility === undefined ? undefined : 'true',
  }
}

export interface OptimizedEntryRenderContext<
  S extends EntrySkeletonType = EntrySkeletonType,
  M extends ChainModifiers = ChainModifiers,
  L extends LocaleCode = LocaleCode,
> extends OptimizedEntryMetadata<S, M, L> {
  readonly getMergeTagValue: OptimizationSdk['getMergeTagValue']
  /**
   * `data-ctfl-*` attributes to spread onto the element that should be tracked.
   *
   * @remarks
   * Populated only when the component renders without a wrapper (`as={false}`). With a wrapper,
   * the wrapper carries the attributes and this is empty, so spreading it again would track the
   * entry twice. Also empty while the entry is unresolved.
   */
  readonly trackingAttributes: OptimizedEntryTrackingAttributes
  /**
   * Callback ref that tracks the element it is attached to without any `data-ctfl-*` attributes.
   *
   * @remarks
   * Attach it to the element that should be tracked, such as `<article ref={trackingRef}>`. It
   * registers the element through the Web SDK's manual `tracking.enableElement` API and is
   * independent of automatic tracking settings: views, clicks, and hovers are tracked unless
   * `trackViews`, `trackClicks`, or `trackHovers` is `false`. Like `trackingAttributes`, it only
   * takes effect when the component renders without a wrapper (`as={false}`) and the entry is
   * resolved; otherwise it does nothing, so the entry is never tracked twice.
   */
  readonly trackingRef: OptimizedEntryTrackingRef
}
export type RenderProp<
  S extends EntrySkeletonType = EntrySkeletonType,
  M extends ChainModifiers = ChainModifiers,
  L extends LocaleCode = LocaleCode,
> = (
  resolvedEntry: OptimizedEntryMetadata<S, M, L>['entry'],
  context: OptimizedEntryRenderContext<S, M, L>,
) => ReactNode
export type OptimizedEntryChildren<
  S extends EntrySkeletonType = EntrySkeletonType,
  M extends ChainModifiers = ChainModifiers,
  L extends LocaleCode = LocaleCode,
> = ReactNode | RenderProp<S, M, L>

export type LoadingLayoutTargetStyle = Pick<CSSProperties, 'display' | 'visibility'>

export function resolveLoadingFallback(loadingFallback: LoadingFallback | undefined): ReactNode {
  if (typeof loadingFallback === 'function') {
    return loadingFallback()
  }

  return loadingFallback
}

export function resolveErrorFallback(
  errorFallback: ErrorFallback | undefined,
  error: Error,
): ReactNode {
  if (typeof errorFallback === 'function') {
    return errorFallback(error)
  }

  return errorFallback
}

export function resolveChildren<
  S extends EntrySkeletonType,
  M extends ChainModifiers,
  L extends LocaleCode,
>(
  children: OptimizedEntryChildren<S, M, L>,
  entry: OptimizedEntryMetadata<S, M, L>['entry'],
  context: OptimizedEntryRenderContext<S, M, L>,
): ReactNode {
  if (typeof children !== 'function') {
    return children
  }

  return children(entry, context)
}

export function resolveLoadingLayoutTargetStyle(
  targetDisplay: OptimizedEntryLoadingTargetDisplay,
  isInvisible: boolean,
): LoadingLayoutTargetStyle {
  return {
    display: targetDisplay,
    visibility: isInvisible ? 'hidden' : undefined,
  }
}

/**
 * Neutral element rendered inside the wrapper to reserve layout while loading.
 */
export interface LoadingLayoutTarget {
  readonly element: WrapperElement
  readonly display: OptimizedEntryLoadingTargetDisplay
}

/** Inline-level hosts: a `span` child is valid and flows inline with them. */
const INLINE_HOSTS: ReadonlySet<string> = new Set([
  'a',
  'abbr',
  'b',
  'bdi',
  'bdo',
  'cite',
  'code',
  'data',
  'dfn',
  'em',
  'i',
  'kbd',
  'label',
  'mark',
  'q',
  's',
  'samp',
  'small',
  'span',
  'strong',
  'sub',
  'sup',
  'time',
  'u',
  'var',
])

/** Block-level hosts that only allow phrasing content, so they take a block-displayed `span`. */
const PHRASING_ONLY_BLOCK_HOSTS: ReadonlySet<string> = new Set([
  'button',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'legend',
  'p',
  'pre',
  'summary',
])

/**
 * Pick the element that hides loading content, or `undefined` when the wrapper itself is hidden.
 *
 * @remarks
 * `loadingAs` picks it explicitly, and `false` hides the wrapper itself. Otherwise the choice
 * follows the wrapper's HTML content model: a `span` inside inline and phrasing-only hosts,
 * otherwise a `div`. Hosts that accept neither, such as `ul`, `table`, or `select`, need
 * `loadingAs`.
 */
export function resolveLoadingLayoutTarget(
  wrapper: WrapperElement | undefined,
  loadingAs?: WrapperElement | false,
): LoadingLayoutTarget | undefined {
  if (wrapper === undefined || loadingAs === false) return undefined
  if (loadingAs !== undefined) {
    return { element: loadingAs, display: INLINE_HOSTS.has(loadingAs) ? 'inline' : 'block' }
  }
  if (INLINE_HOSTS.has(wrapper)) return { element: 'span', display: 'inline' }
  if (PHRASING_ONLY_BLOCK_HOSTS.has(wrapper)) return { element: 'span', display: 'block' }

  return { element: 'div', display: 'block' }
}
