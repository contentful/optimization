import type {
  OptimizedEntryLoadingTargetDisplay,
  OptimizedEntryMetadata,
  OptimizedEntryTrackingAttributes,
} from '@contentful/optimization-web/presentation'
import type { ChainModifiers, EntrySkeletonType, LocaleCode } from 'contentful'
import type { CSSProperties, JSX, ReactNode } from 'react'
import type { OptimizationSdk } from '../context/OptimizationContext'
import type { OptimizedEntryTrackingRef } from './useTrackingRef'

export type LoadingFallback = ReactNode | (() => ReactNode)
export type ErrorFallback = ReactNode | ((error: Error) => ReactNode)
/**
 * HTML void elements. They cannot have children, so they cannot host optimized entry content.
 */
const VOID_ELEMENTS = [
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'keygen',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
] as const
type VoidElement = (typeof VOID_ELEMENTS)[number]
const VOID_ELEMENT_NAMES: ReadonlySet<string> = new Set(VOID_ELEMENTS)
export type WrapperElement = Exclude<keyof JSX.IntrinsicElements, VoidElement>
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
 * Report whether a wrapper element name is a void element that cannot have children.
 *
 * @remarks
 * The `WrapperElement` type already excludes void elements; this guards untyped callers and casts.
 */
export function isVoidWrapperElement(element: string): boolean {
  return VOID_ELEMENT_NAMES.has(element)
}

/**
 * Neutral element rendered inside the wrapper to reserve layout while loading.
 */
export interface LoadingLayoutTarget {
  readonly element: 'div' | 'span'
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

/** Block-level hosts that allow flow content, so they take a `div`. */
const FLOW_HOSTS: ReadonlySet<string> = new Set([
  'address',
  'article',
  'aside',
  'blockquote',
  'caption',
  'dd',
  'details',
  'dialog',
  'div',
  'fieldset',
  'figcaption',
  'figure',
  'footer',
  'form',
  'header',
  'li',
  'main',
  'nav',
  'section',
  'td',
  'th',
])

/**
 * Pick the neutral loading layout target for a wrapper by its HTML content model.
 *
 * @returns `undefined` when no nested element is valid inside the wrapper, such as list, table,
 * select, SVG, or any element not known to accept `div` or `span` children. The wrapper itself
 * then acts as the loading layout target.
 */
export function resolveLoadingLayoutTarget(
  wrapper: WrapperElement,
): LoadingLayoutTarget | undefined {
  if (INLINE_HOSTS.has(wrapper)) return { element: 'span', display: 'inline' }
  if (PHRASING_ONLY_BLOCK_HOSTS.has(wrapper)) return { element: 'span', display: 'block' }
  if (FLOW_HOSTS.has(wrapper)) return { element: 'div', display: 'block' }

  return undefined
}
