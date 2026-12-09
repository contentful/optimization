import type {
  OptimizedEntryProps,
  OptimizedEntryRenderContext,
} from '@contentful/optimization-react-web'
import type { ChainModifiers, EntrySkeletonType, LocaleCode } from 'contentful'
import { createElement, Fragment, type JSX, type ReactElement, type ReactNode } from 'react'
import {
  getServerTrackingAttributes,
  type ServerTrackingAttributeOptions,
  type ServerTrackingAttributes,
  type ServerTrackingBaselineEntry,
  type ServerTrackingResolvedData,
} from './tracking-attributes'

type ServerRenderProp = (
  entry: ServerTrackingResolvedData['entry'],
  context: OptimizedEntryRenderContext,
) => ReactNode
type ServerOptimizedEntryChildren = ReactNode | ServerRenderProp

export function toServerOptimizedEntryChildren(
  children: OptimizedEntryProps['children'],
): ServerOptimizedEntryChildren
export function toServerOptimizedEntryChildren(
  children: OptimizedEntryProps['children'] | ServerOptimizedEntryChildren,
): OptimizedEntryProps['children'] | ServerOptimizedEntryChildren {
  return children
}

type ServerEntryRendererOwnProps<
  TElement extends keyof JSX.IntrinsicElements,
  S extends EntrySkeletonType,
  M extends ChainModifiers,
  L extends LocaleCode,
> = ServerTrackingAttributeOptions & {
  /** Element to render. Pass `false` to render no wrapper and only the children. */
  readonly as?: TElement | false
  readonly baselineEntry: ServerTrackingBaselineEntry<S, M, L>
  readonly children?: ReactNode
  /** Accepted for parity with the client component; the server wrapper has no display styling. */
  readonly displayContents?: boolean
  /** Accepted for parity with the client component; the server renders no loading element. */
  readonly loadingAs?: keyof JSX.IntrinsicElements | false
  readonly resolvedData: ServerTrackingResolvedData<S, M, L>
}

type DataCtflAttributeName = `data-ctfl-${string}`

type ServerEntryRendererProps<
  TElement extends keyof JSX.IntrinsicElements = 'div',
  S extends EntrySkeletonType = EntrySkeletonType,
  M extends ChainModifiers = ChainModifiers,
  L extends LocaleCode = LocaleCode,
> = ServerEntryRendererOwnProps<TElement, S, M, L> &
  Omit<
    JSX.IntrinsicElements[TElement],
    keyof ServerEntryRendererOwnProps<TElement, S, M, L> | DataCtflAttributeName
  >

export function renderOptimizedEntryOnServer<
  TElement extends keyof JSX.IntrinsicElements = 'div',
  S extends EntrySkeletonType = EntrySkeletonType,
  M extends ChainModifiers = ChainModifiers,
  L extends LocaleCode = LocaleCode,
>({
  as,
  baselineEntry,
  children,
  clickable,
  displayContents: _displayContents,
  loadingAs: _loadingAs,
  resolvedData,
  trackClicks,
  trackHovers,
  trackViews,
  ...htmlProps
}: ServerEntryRendererProps<TElement, S, M, L>): ReactElement {
  const Element = as ?? 'div'
  const trackingAttributes: ServerTrackingAttributes = getServerTrackingAttributes(
    baselineEntry,
    resolvedData,
    {
      clickable,
      trackClicks,
      trackHovers,
      trackViews,
    },
  )

  const content = resolvedData.isEmptyVariant === true ? null : children

  if (Element === false) {
    return createElement(Fragment, null, content)
  }

  return createElement(Element, { ...htmlProps, ...trackingAttributes }, content)
}

export function resolveOptimizedEntryChildren(
  children: ServerOptimizedEntryChildren,
  entry: ServerTrackingResolvedData['entry'],
  context: OptimizedEntryRenderContext,
): ReactNode {
  if (context.resolvedData.isEmptyVariant === true) return null

  return typeof children === 'function' ? children(entry, context) : children
}

const NOOP_TRACKING_REF: OptimizedEntryRenderContext['trackingRef'] = () => undefined

/**
 * Tracking fields exposed on the render context. Attributes are only populated without a wrapper
 * (`as: false`), where the caller spreads them onto its own element; with a wrapper they are
 * already on the wrapper. The ref does nothing on the server because refs do not run there.
 */
export function getContextTracking(
  options: ServerTrackingAttributeOptions & { readonly as?: unknown },
  baselineEntry: ServerTrackingBaselineEntry,
  resolvedData: ServerTrackingResolvedData,
): Pick<OptimizedEntryRenderContext, 'trackingAttributes' | 'trackingRef'> {
  return {
    trackingAttributes:
      options.as === false ? getServerTrackingAttributes(baselineEntry, resolvedData, options) : {},
    trackingRef: NOOP_TRACKING_REF,
  }
}
