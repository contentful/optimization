'use client'

import type { OptimizationSdk } from './context/OptimizationContext'

export type { OptimizationWebRuntime } from '@contentful/optimization-web'
export type {
  AnalyticsOptimizationHandoff,
  BrowserOptimizationHandoff,
  ContentOptimizationHandoff,
  ContentOptimizationHydrationMode,
  OptimizationHydrationMode,
} from '@contentful/optimization-web/handoff'
export { OPTIMIZED_ENTRY_HOST_DISPLAY } from '@contentful/optimization-web/presentation'
export type {
  OptimizedEntrySnapshot,
  OptimizedEntryTrackingAttributes,
} from '@contentful/optimization-web/presentation'
export type {
  AutoPageEmissionContext,
  AutoPagePayload,
  AutoPagePayloadOptions,
  AutoPageRouteState,
} from './auto-page/types'
export type { InitialAutoPageEvent } from './auto-page/useAutoPageEmitter'
export type {
  BeforeInitialPageClient,
  BeforeInitialPageOptions,
} from './before-initial-page/beforeInitialPage'
export { LiveUpdatesContext } from './context/LiveUpdatesContext'
export type { LiveUpdatesContextValue } from './context/LiveUpdatesContext'
export { OptimizationContext } from './context/OptimizationContext'
export type { OptimizationContextValue, OptimizationSdk } from './context/OptimizationContext'
export { useEntryResolver } from './hooks/useEntryResolver'
export type { UseEntryResolverResult } from './hooks/useEntryResolver'
export { useLiveUpdates } from './hooks/useLiveUpdates'
export { useMergeTagResolver } from './hooks/useMergeTagResolver'
export type { UseMergeTagResolverResult } from './hooks/useMergeTagResolver'
export { useOptimization, useOptimizationContext } from './hooks/useOptimization'
export { useOptimizationActions } from './hooks/useOptimizationActions'
export type { UseOptimizationActionsResult } from './hooks/useOptimizationActions'
export {
  useCanOptimizeState,
  useConsentState,
  useEventStreamState,
  useProfileState,
  useSelectedOptimizationsState,
} from './hooks/useOptimizationState'
export { OptimizedEntry } from './optimized-entry/OptimizedEntry'
export type {
  OptimizedEntryBaselineProps,
  OptimizedEntryErrorFallback,
  OptimizedEntryLoadingFallback,
  OptimizedEntryManagedProps,
  OptimizedEntryProps,
  OptimizedEntryRenderContext,
  OptimizedEntryRenderProp,
  OptimizedEntryWrapperElement,
  OptimizedEntryWrapperProps,
} from './optimized-entry/OptimizedEntry'
export {
  resolveChildren,
  resolveErrorFallback,
  resolveLoadingFallback,
} from './optimized-entry/optimizedEntryUtils'
export type { OptimizedEntryChildren } from './optimized-entry/optimizedEntryUtils'
export { useOptimizedEntry, useOptimizedEntrySnapshot } from './optimized-entry/useOptimizedEntry'
export type {
  UseOptimizedEntryBaselineParams,
  UseOptimizedEntryManagedParams,
  UseOptimizedEntryParams,
  UseOptimizedEntryResult,
  UseOptimizedEntrySnapshotParams,
} from './optimized-entry/useOptimizedEntry'
export type { OptimizedEntryTrackingRef } from './optimized-entry/useTrackingRef'
export { LiveUpdatesProvider } from './provider/LiveUpdatesProvider'
export type { LiveUpdatesProviderProps } from './provider/LiveUpdatesProvider'
export { OptimizationProvider } from './provider/OptimizationProvider'
export type {
  OnStatesReady,
  OptimizationProviderConfigProps,
  OptimizationProviderProps,
  TrackEntryInteractionOptions,
} from './provider/OptimizationProvider'
export { OptimizationAnalyticsRoot } from './root/OptimizationAnalyticsRoot'
export type { OptimizationAnalyticsRootProps } from './root/OptimizationAnalyticsRoot'
export { OptimizationRoot } from './root/OptimizationRoot'
export type { OptimizationRootProps } from './root/OptimizationRoot'
export {
  prefetchManagedEntries,
  type ManagedEntryDescriptor,
  type ManagedEntryHandoff,
  type ManagedEntryPrefetchRuntime,
} from './server-optimized-entries'
export type ContentfulOptimizationOrNull = OptimizationSdk | null
