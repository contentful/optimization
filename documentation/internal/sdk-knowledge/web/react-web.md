# React Web (`@contentful/optimization-react-web`) — SDK knowledge

<!-- feeds-guides: documentation/guides/integrating-the-react-web-sdk-in-a-react-app.md -->

> Internal, verified reference. Not a guide. Facts only, each with a source pointer verified against
> packages/\*\*/src.

Shared vocabulary and SDK-neutral concepts: see [`../shared/vocabulary.md`](../shared/vocabulary.md)
and [`../shared/concepts.md`](../shared/concepts.md). This file records only React-Web specifics.
Wraps the lower-level `@contentful/optimization-web` browser SDK in React providers/hooks/component.
Package source root: `packages/web/frameworks/react-web-sdk/src`; underlying Web SDK:
`packages/web/web-sdk/src`; shared core: `packages/universal/core-sdk/src`.

## Package & entry points

| Import path                                                 | Purpose                                                                                                                                                                                      | source                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@contentful/optimization-react-web`                        | `OptimizationRoot`, `OptimizationProvider`, `LiveUpdatesProvider`, `OptimizedEntry`, all hooks                                                                                               | react-web-sdk#root/OptimizationRoot.tsx#OptimizationRoot; react-web-sdk#provider/OptimizationProvider.tsx#OptimizationProvider; react-web-sdk#provider/LiveUpdatesProvider.tsx#LiveUpdatesProvider; react-web-sdk#optimized-entry/OptimizedEntry.tsx#OptimizedEntry                                                                                     |
| `@contentful/optimization-react-web/router/react-router`    | `ReactRouterAutoPageTracker`                                                                                                                                                                 | react-web-sdk#router/react-router.tsx#ReactRouterAutoPageTracker                                                                                                                                                                                                                                                                                        |
| `@contentful/optimization-react-web/router/tanstack-router` | TanStack Router auto page tracker                                                                                                                                                            | react-web-sdk#router/tanstack-router.tsx#TanStackRouterAutoPageTracker                                                                                                                                                                                                                                                                                  |
| `@contentful/optimization-react-web/router/next-pages`      | Next.js Pages Router auto page tracker (React-Web-only setups)                                                                                                                               | react-web-sdk#router/next-pages.tsx#NextPagesAutoPageTracker                                                                                                                                                                                                                                                                                            |
| `@contentful/optimization-react-web/router/next-app`        | Next.js App Router auto page tracker (React-Web-only setups)                                                                                                                                 | react-web-sdk#router/next-app.tsx#NextAppAutoPageTracker                                                                                                                                                                                                                                                                                                |
| `@contentful/optimization-react-web/api-schemas`            | Type guards `isMergeTagEntry`, `isRichTextDocument`                                                                                                                                          | react-web-sdk#api-schemas.ts; core-sdk#contentful/typeGuards.ts#isMergeTagEntry; core-sdk#contentful/typeGuards.ts#isRichTextDocument                                                                                                                                                                                                                   |
| `@contentful/optimization-core/entry-source`                | Framework-adapter primitives for managed fetch: `prefetchManagedEntries`, `createOptimizedEntryLoadingEntry`, `getOptimizedEntrySourceKey`, `OptimizedEntrySourceController` + handoff types | core-sdk#entry-source.ts; core-sdk#OptimizedEntrySourceController.ts#prefetchManagedEntries; core-sdk#OptimizedEntrySourceController.ts#createOptimizedEntryLoadingEntry; core-sdk#managed-entry-key.ts#getOptimizedEntrySourceKey; core-sdk#OptimizedEntrySourceController.ts#OptimizedEntrySourceController; core-sdk#CoreBase.ts#ManagedEntryHandoff |
| `@contentful/optimization-react-web/handoff`                | Pass-through Web handoff types and content hydration helper                                                                                                                                  | react-web-sdk#handoff.ts; web-sdk#handoff.ts#BrowserOptimizationHandoff; web-sdk#handoff.ts#hydrateOptimizationHandoff                                                                                                                                                                                                                                  |
| `@contentful/optimization-react-web/analytics`              | Pass-through analytics-only Web runtime helpers                                                                                                                                              | react-web-sdk#analytics.ts; web-sdk#analytics.ts#initializeOptimizationAnalyticsRuntime; web-sdk#analytics.ts#hydrateOptimizationAnalyticsHandoff                                                                                                                                                                                                       |
| `@contentful/optimization-react-web/tracking-attributes`    | Pass-through server/static tracking-attribute resolver                                                                                                                                       | react-web-sdk#tracking-attributes.ts; web-sdk#presentation/OptimizedEntryTrackingAttributes.ts#resolveOptimizedEntryTrackingAttributes                                                                                                                                                                                                                  |
| `@contentful/optimization-react-web/logger`                 | `createScopedLogger`                                                                                                                                                                         | react-web-sdk#logger.ts; api-client#lib/logger/Logger.ts#createScopedLogger                                                                                                                                                                                                                                                                             |

## Setup / initialization and binding

- Configured `api.location` passes through `OptimizationRoot` and the owned provider to the Web
  SDK as a runtime-wide Experience request default; injected providers use their supplied SDK's
  configuration. Shared behavior is recorded under
  [API transport scope](../shared/concepts.md#api-transport-scope).
  source: react-web-sdk#root/OptimizationRoot.tsx#OptimizationRoot; react-web-sdk#provider/OptimizationProvider.tsx#createOwnedSdkBinding; react-web-sdk#provider/OptimizationProvider.tsx#createInjectedSdkBinding; kb:shared/concepts.md
- The owned provider captures its initial props and constructs its SDK in a mount-only effect.
  Passing replacement `api` or `api.location` props through the root/provider after mounting does
  not reconfigure the live SDK's default; this follows the
  [Web initialization contract](./web.md#setup--initialization-and-binding).
  source: react-web-sdk#root/OptimizationRoot.tsx#DefaultOptimizationRoot; react-web-sdk#provider/OptimizationProvider.tsx#OptimizationProvider; kb:web/web.md
- Configure by passing props directly to `OptimizationRoot`; mount it exactly once around the subtree
  that uses the SDK. It composes `OptimizationProvider` + `LiveUpdatesProvider`, creates the Web SDK
  instance after React commits, and destroys it on unmount.
  source: react-web-sdk#root/OptimizationRoot.tsx#OptimizationRoot
- An owned root with `beforeInitialPage` resolves its watchdog before mounting the provider.
  Omission uses 3,000 ms, and positive finite configured values are accepted. `0`, negative values,
  `NaN`, and either infinity synchronously throw
  `TypeError('beforeInitialPage.maxWaitMs must be a positive finite number.')`; the provider,
  callback, page, `onError`, and watchdog do not run.
  source: react-web-sdk#before-initial-page/beforeInitialPage.ts#resolveBeforeInitialPageMaxWaitMs; react-web-sdk#root/OptimizationRoot.tsx#OptimizationRoot
- `OptimizationRootProps` extends `OptimizationProviderConfigProps` and adds `liveUpdates`,
  `routeKey`, `buildPagePayload`, and `initialPagePayload`.
  source: react-web-sdk#root/OptimizationRoot.tsx#OptimizationRootProps
  - `spaceId`, `environment` (optional, default `'master'`, Experience and Insights APIs), and
    `fetchOptions?` — `CoreConfig` via `api-client` `ApiConfig`.
    source: core-sdk#CoreBase.ts#CoreConfig; api-client#ApiClientBase.ts#ApiConfig; api-client#ApiClientBase.ts#DEFAULT_ENVIRONMENT
  - `locale`, `logLevel?` — `core-sdk` `CoreConfig`.
    source: core-sdk#CoreBase.ts#CoreConfig
  - `defaults` (`consent`, `persistenceConsent`), `api?`, `allowedEventTypes?`, `onEventBlocked?`,
    `queuePolicy?` — `core-sdk` `CoreStatefulConfig`; read the exact `api` surface from
    `CoreSharedApiConfig`.
    source: core-sdk#CoreStateful.ts#CoreStatefulConfig; core-sdk#StatefulDefaults.ts#StatefulDefaults; core-sdk#CoreApiConfig.ts#CoreSharedApiConfig
  - `app` (`name`, `version`), `cookie?` (`domain`, `expires` days) — `web-sdk`
    `OptimizationWebConfig`; `web-sdk` `CookieAttributes`.
    source: web-sdk#ContentfulOptimization.ts#OptimizationWebConfig; web-sdk#lib/cookies.ts#CookieAttributes
  - `trackEntryInteraction?`, `onStatesReady?`, `handoff?`, `hydration?`.
    source: react-web-sdk#provider/OptimizationProvider.tsx#OptimizationProviderConfigProps; react-web-sdk#provider/OptimizationProvider.tsx#OptimizationHandoffProps
  - **Managed entry fetching:** the component and hook surfaces inherit the shared opt-in behavior
    through the app-owned Contentful client: flat `entryId` + `entryQuery`, or an ID/slug object
    descriptor under `managedEntry`; see
    [`../shared/concepts.md`](../shared/concepts.md#entry-source-boundary-managed-or-manual).
    Prop-surface chain: `CoreConfig.contentful` →
    `CoreStatefulConfig` → `OptimizationWebConfig` → `OptimizationRootSdkConfig` →
    `OptimizationProviderConfigProps` → `OptimizationRootProps`.
    source: core-sdk#CoreBase.ts#ContentfulConfig; core-sdk#CoreBase.ts#ContentfulEntryClient; core-sdk#CoreBase.ts#ContentfulEntryQuery; core-sdk#CoreBase.ts#CoreConfig; core-sdk#CoreBase.ts#fetchContentfulEntry; core-sdk#CoreBase.ts#fetchOptimizedEntry; core-sdk#CoreBase.ts#clearContentfulEntryCache
  - **`handoff.entries?: readonly ManagedEntryHandoff[]` (server/static/edge handoff):** seeds
    baseline entries produced before browser startup so matching managed ID or slug sources render
    without a client round-trip. Slug handoffs are indexed under both their lookup descriptor and
    resolved `sys.id`, so default and explicit `slug` field descriptors match the same snapshot.
    source: react-web-sdk#provider/OptimizationProvider.tsx#OptimizationHandoffProps; react-web-sdk#provider/OptimizationProvider.tsx#createPrefetchedManagedEntries; react-web-sdk#server-optimized-entries.ts; core-sdk#CoreBase.ts#ManagedEntryHandoff
  - **`prefetchManagedEntries?: readonly ManagedEntryDescriptor[]` (client cache warming):** after
    the live SDK is ready, the provider calls `runtime.prefetchManagedEntries(descriptors)` to warm
    the configured managed-entry cache.
    source: react-web-sdk#provider/OptimizationProvider.tsx#OptimizationHandoffProps; core-sdk#CoreBase.ts#ManagedEntryDescriptor; core-sdk#OptimizedEntrySourceController.ts#ManagedEntryPrefetchRuntime
- `OptimizationProvider` publishes content handoff hydration mode through React context; its
  `hydration` prop overrides `handoff.hydration` before optimized entries consume the handoff.
  source: react-web-sdk#provider/OptimizationProvider.tsx#OptimizationProvider; react-web-sdk#context/OptimizationHydrationContext.tsx#OptimizationHydrationContext
- Mount once. A second **owned** instance in the same browser runtime throws
  `ContentfulOptimization is already initialized`.
  source: web-sdk#ContentfulOptimization.ts#ContentfulOptimization
- Analytics-only root: `OptimizationAnalyticsRoot` initializes a narrow analytics runtime after
  commit, hydrates an analytics-only handoff in a layout effect, emits or skips the initial route
  through the handoff's `initialPageEvent`, and renders children without providing content
  resolution context. A skipped initial route remains skipped across React StrictMode effect replay;
  after the route key changes, later hydrations emit route changes through the analytics runtime.
  Unmounts and newer hydrations cancel in-flight analytics hydration before it can apply state, warn,
  or track the page.
  source: react-web-sdk#root/OptimizationAnalyticsRoot.tsx#OptimizationAnalyticsRoot; react-web-sdk#root/OptimizationAnalyticsRoot.tsx#initializeAnalyticsRuntime; web-sdk#analytics.ts#initializeOptimizationAnalyticsRuntime; web-sdk#analytics.ts#hydrateOptimizationAnalyticsHandoff
- `onStatesReady` receives live SDK states during provider setup after the owned/injected SDK exists
  and, when a handoff is present, after live SDK hydration. With `onStatesReady` supplied, the
  provider renders children first against a snapshot runtime, invokes `onStatesReady` before it
  publishes the live runtime, and then rerenders children under the live runtime; provider-managed
  state subscribers registered there observe child auto-page effects that emit through that live
  runtime.
  source: react-web-sdk#provider/OptimizationProvider.tsx#OptimizationProvider; react-web-sdk#provider/OptimizationProvider.tsx#bindOnStatesReady; web-sdk#presentation/optimizationRootRuntime.ts#createOptimizationRootSdkBinding; core-sdk#runtime/SnapshotRuntime.ts#SnapshotRuntime; react-web-sdk#provider/OptimizationProvider.onStatesReady.test.tsx

## Components & hooks

| Name                                                | Kind      | Import path                      | Key props/args                                                                                                                                               | Returns                                                                                                                                                                                                                                                                                                    | source                                                                                                                                                                                                                                                                      |
| --------------------------------------------------- | --------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `OptimizationRoot`                                  | component | root                             | config props above; `handoff?`; `hydration?`; `routeKey?`; `buildPagePayload?`; `initialPagePayload?`; `liveUpdates?`; `prefetchManagedEntries?`; `children` | element                                                                                                                                                                                                                                                                                                    | react-web-sdk#root/OptimizationRoot.tsx#OptimizationRoot; react-web-sdk#root/OptimizationRoot.tsx#OptimizationRootProps; react-web-sdk#provider/OptimizationProvider.tsx#OptimizationHandoffProps                                                                           |
| `OptimizationAnalyticsRoot`                         | component | root                             | analytics-only `handoff`; `routeKey`; `buildPagePayload`; `children`                                                                                         | element                                                                                                                                                                                                                                                                                                    | react-web-sdk#root/OptimizationAnalyticsRoot.tsx#OptimizationAnalyticsRoot; react-web-sdk#root/OptimizationAnalyticsRoot.tsx#OptimizationAnalyticsRootProps                                                                                                                 |
| `OptimizationProvider`                              | provider  | root                             | `sdk={optimization}` (injected) OR config; `onStatesReady?`, `handoff?`, `hydration?`, `prefetchManagedEntries?`                                             | always renders children                                                                                                                                                                                                                                                                                    | react-web-sdk#provider/OptimizationProvider.tsx#OptimizationProvider; react-web-sdk#provider/OptimizationProvider.tsx#OptimizationHandoffProps                                                                                                                              |
| `LiveUpdatesProvider`                               | provider  | root                             | required for `OptimizedEntry`/`useOptimizedEntry`/`useLiveUpdates` when composing providers by hand                                                          | element                                                                                                                                                                                                                                                                                                    | react-web-sdk#provider/LiveUpdatesProvider.tsx#LiveUpdatesProvider; react-web-sdk#hooks/useLiveUpdates.ts#useLiveUpdates                                                                                                                                                    |
| `OptimizedEntry`                                    | component | root                             | Manual `baselineEntry`, flat `entryId` + `entryQuery`, or object descriptor under `managedEntry`                                                             | element or `null`                                                                                                                                                                                                                                                                                          | react-web-sdk#optimized-entry/OptimizedEntry.tsx#OptimizedEntry; react-web-sdk#optimized-entry/OptimizedEntry.tsx#OptimizedEntrySourceProps                                                                                                                                 |
| `ReactRouterAutoPageTracker`                        | component | `/router/react-router`           | `getPagePayload?`, `pagePayload?` (no `initialPageEvent`)                                                                                                    | `null`                                                                                                                                                                                                                                                                                                     | react-web-sdk#router/react-router.tsx#ReactRouterAutoPageTracker                                                                                                                                                                                                            |
| next-pages / next-app tracker                       | component | `/router/next-pages` or next-app | also accept `initialPageEvent`                                                                                                                               | `null`                                                                                                                                                                                                                                                                                                     | react-web-sdk#router/next-pages.tsx#NextPagesAutoPageTracker; react-web-sdk#router/next-app.tsx#NextAppAutoPageTracker                                                                                                                                                      |
| `useOptimizationContext`                            | hook      | root                             | —                                                                                                                                                            | `{ sdk, error }` (`sdk` seeded, defined from 1st render; `error` on init fail)                                                                                                                                                                                                                             | react-web-sdk#hooks/useOptimization.ts#useOptimizationContext; react-web-sdk#context/OptimizationContext.tsx#OptimizationContextValue                                                                                                                                       |
| `useOptimization`                                   | hook      | root                             | —                                                                                                                                                            | SDK instance; **throws** if unavailable / no provider                                                                                                                                                                                                                                                      | react-web-sdk#hooks/useOptimization.ts#useOptimization                                                                                                                                                                                                                      |
| `useOptimizedEntry`                                 | hook      | root                             | Same `baselineEntry`, flat ID, or `managedEntry` object-descriptor source model                                                                              | `{ canOptimize, baselineEntry, entry, error, isLoading, isPresentationReady, isResolved, metadata, resolvedData, selectedOptimization, selectedOptimizations }` (`error` is `Error \| undefined`; `entry`/`baselineEntry`/`metadata`/`selectedOptimization(s)` `undefined` while managed fetch unresolved) | react-web-sdk#optimized-entry/useOptimizedEntry.ts#useOptimizedEntry; react-web-sdk#optimized-entry/useOptimizedEntry.ts#UseOptimizedEntryResult                                                                                                                            |
| `prefetchManagedEntries`                            | function  | root / `entry-source`            | Managed entry prefetch                                                                                                                                       | Handoffs retain their normalized source and baseline; slug handoffs use the fetched `sys.id`                                                                                                                                                                                                               | react-web-sdk#server-optimized-entries.ts; core-sdk#OptimizedEntrySourceController.ts#prefetchManagedEntries; core-sdk#OptimizedEntrySourceController.ts#ManagedEntryPrefetchRuntime; core-sdk#CoreBase.ts#ManagedEntryDescriptor; core-sdk#CoreBase.ts#ManagedEntryHandoff |
| `useConsentState`                                   | hook      | root                             | —                                                                                                                                                            | `boolean` or `undefined`                                                                                                                                                                                                                                                                                   | react-web-sdk#hooks/useOptimizationState.ts#useConsentState                                                                                                                                                                                                                 |
| `useEventStreamState`                               | hook      | root                             | —                                                                                                                                                            | latest accepted event payload or `undefined`; a current value, not an observable                                                                                                                                                                                                                           | react-web-sdk#hooks/useOptimizationState.ts#useEventStreamState                                                                                                                                                                                                             |
| `useProfileState` / `useSelectedOptimizationsState` | hook      | root                             | —                                                                                                                                                            | profile (`id`, `traits`) / selected optimizations                                                                                                                                                                                                                                                          | react-web-sdk#hooks/useOptimizationState.ts#useProfileState; react-web-sdk#hooks/useOptimizationState.ts#useSelectedOptimizationsState                                                                                                                                      |
| `useOptimizationActions`                            | hook      | root                             | —                                                                                                                                                            | `{ setConsent, flushEvents, identifyUser, trackPageView, resetUser, trackScreen, trackEvent }` (each bound to the SDK method named in its type: `consent`/`flush`/`identify`/`page`/`reset`/`screen`/`track`)                                                                                              | react-web-sdk#hooks/useOptimizationActions.ts#useOptimizationActions; react-web-sdk#hooks/useOptimizationActions.ts#UseOptimizationActionsResult                                                                                                                            |
| `useMergeTagResolver`                               | hook      | root                             | —                                                                                                                                                            | `{ getMergeTagValue }`                                                                                                                                                                                                                                                                                     | react-web-sdk#hooks/useMergeTagResolver.ts#useMergeTagResolver; react-web-sdk#hooks/useMergeTagResolver.ts#UseMergeTagResolverResult                                                                                                                                        |

Note: `useOptimizationContext` is safe during render (returns the seeded snapshot runtime, whose
actions are inert no-ops until live); `useOptimization` throws only on init failure / missing
provider, so it is safe during render too, but is framed for post-mount code (handlers/effects).
source: core-sdk#runtime/SnapshotRuntime.ts#SnapshotRuntime; core-sdk#runtime/SnapshotRuntime.ts#createSnapshotRuntime

## Render / entry resolution

- **Entry source (managed or manual):** `OptimizedEntry` / `useOptimizedEntry` use `baselineEntry`
  for an app-fetched entry, use `entryId` + `entryQuery` for the flat managed ID path, and put
  object descriptors under `managedEntry`. A slug descriptor's field defaults to `slug`; changing
  any lookup part refetches, while stale results are ignored. Managed fetch requires
  `contentful: { client }` on the root; without it the managed path has no client. Successful
  metadata, callbacks, and tracking use the fetched entry's `sys.id` rather than its lookup slug.
  `errorFallback` / `onEntryError` handle either managed lookup failure. See
  [`../shared/concepts.md`](../shared/concepts.md#entry-source-boundary-managed-or-manual).
  source: react-web-sdk#optimized-entry/OptimizedEntry.tsx#OptimizedEntrySourceProps; react-web-sdk#optimized-entry/useOptimizedEntry.ts#UseOptimizedEntryParams; core-sdk#OptimizedEntrySourceController.ts#OptimizedEntrySourceController; concept:entry-personalization-and-variant-resolution
- `OptimizedEntry` and `useOptimizedEntry` carry one caller-supplied skeleton set through hook state,
  metadata, render props, and resolution callbacks; baseline and resolved metadata entries use that
  same set. The set does not affect runtime variant choice. Shared modeling and narrowing behavior:
  see
  [`../shared/concepts.md`](../shared/concepts.md#entry-resolution).
  source: react-web-sdk#optimized-entry/optimizedEntryUtils.ts#RenderProp; react-web-sdk#optimized-entry/useOptimizedEntry.ts#UseOptimizedEntryResult; core-sdk#OptimizedEntryMetadata.ts#OptimizedEntryMetadata; react-web-sdk#optimized-entry/OptimizedEntry.tsx#OptimizedEntry
- `OptimizedEntry` keeps its host and tracking attributes for an empty result but does not invoke or
  render its consumer children. An absent empty-variant flag renders normally.
  source: react-web-sdk#optimized-entry/OptimizedEntry.tsx#OptimizedEntry
- `useEntryResolver().resolveEntry()` returns only the entry, so an empty result is indistinguishable
  from its retained baseline entry. Manual render decisions use `resolveEntryData()` or
  `resolveOptimizedEntry()` and inspect the full result.
  source: react-web-sdk#hooks/useEntryResolver.ts#useEntryResolver
- `useOptimizedEntrySnapshot` attaches its controller listener, adopts readiness and options, and
  connects during React layout effects. Loading, committed content, and `preserve-server` adoption
  settle before browser paint; preserved content stays visible through snapshot-to-live adoption.
  source: react-web-sdk#optimized-entry/useOptimizedEntry.ts#useOptimizedEntrySnapshot; web-sdk#presentation/OptimizedEntryController.ts#OptimizedEntryController
- Before-initial-page readiness applies only inside a root with `beforeInitialPage` and holds an open
  presentation until the direct page attempt reaches terminality. `preserve-server`, a permitted
  pre-existing seed, and an existing commitment remain visible. The entry's existing deadline can
  commit baseline first, and default non-live behavior keeps that fallback after the
  before-initial-page work later finishes.
  Outside this root path, the readiness context defaults to ready.
  source: react-web-sdk#context/BeforeInitialPageContext.tsx#BeforeInitialPageContext; react-web-sdk#optimized-entry/useOptimizedEntry.ts#useOptimizedEntrySnapshot; web-sdk#presentation/OptimizedEntryController.ts#OptimizedEntryController
- **Loading model:** default `client-only-hidden-until-ready` hydration renders baseline as a hidden
  layout target, commits resolved content when ready, and commits baseline after a settled failure or
  a **5s** timeout (`BASELINE_REVEAL_TIMEOUT_MS = 5000`) if resolution remains open;
  `loadingFallback` shows custom UI in that window. A committed presentation does not return to
  loading. `preserve-server` hydration keeps content visible through adoption and suppresses loading
  fallback and hidden-layout behavior.
  source: web-sdk#presentation/OptimizedEntryController.ts#BASELINE_REVEAL_TIMEOUT_MS; web-sdk#presentation/OptimizedEntryController.ts#OptimizedEntryController; web-sdk#presentation/OptimizedEntryLoadingPresentation.ts#resolveLoadingPresentation; react-web-sdk#optimized-entry/OptimizedEntry.tsx#OptimizedEntry; react-web-sdk#optimized-entry/useOptimizedEntry.ts#useOptimizedEntrySnapshot; react-web-sdk#context/OptimizationHydrationContext.tsx#useOptimizationHydrationMode
- **Double-wrap:** nested `OptimizedEntry` sharing a baseline id returns `null` + dev-only warning
  (gated `NODE_ENV !== 'production'`); different baseline ids are fine.
  source: react-web-sdk#optimized-entry/optimizedEntryGuards.ts#useDuplicateBaselineGuard; web-sdk#presentation/OptimizedEntryController.ts#resolveOptimizedEntryNestingState
- **Host element:** wraps in a layout-neutral element, `display: contents` by default
  (`OPTIMIZED_ENTRY_HOST_DISPLAY = 'contents'`); `as` accepts any non-void intrinsic element
  name (default `'div'`; void elements are rejected by the type only); `displayContents={false}` omits the `display: contents` style (default
  `true`; recommended with semantic or structural `as` such as `li`, `ul`, `nav`, table parts, headings). The loading layout target is a neutral element chosen by `as`'s content model (`span` for
  inline and phrasing-only hosts, `div` otherwise, so hosts that reject both, such as lists and
  tables, need `loadingAs`: an element name overrides the choice, `false` hides the wrapper itself). Plain-node children still emit tracking attributes.
  `wrapperProps` (`OptimizedEntryWrapperProps`: `HTMLAttributes` minus `children`, plus `data-*`) is spread onto the wrapper in every state; `style` merges as `display: contents` then consumer style then loading `visibility: hidden`, SDK-set `data-ctfl-*` values override consumer ones, a `data-testid` in `wrapperProps` overrides `testId`, and it has no effect with `as={false}`.
  `as={false}` renders no wrapper: the render context's `trackingAttributes` carries the host
  attributes (empty when a wrapper is present or unresolved), a baseline that would be hidden is
  withheld until the reveal timeout (`loadingFallback` renders before then), and an empty variant
  renders nothing. `useOptimizedEntry` accepts `clickable`/`trackClicks`/`trackHovers`/`trackViews`
  and `hasCustomLoadingFallback`/`targetDisplay` (forwarded to the snapshot), and returns
  `trackingAttributes`, `isEmptyVariant`, `loadingPresentation`, and `trackingRef`. `trackingRef` (also in the
  render context, a no-op unless `as={false}` and the entry is resolved) is a callback ref that calls
  `tracking.enableElement` for views, clicks (with `clickable`), and hovers, defaulting each to on
  unless its option is `false`, independent of automatic tracking settings, and calls
  `tracking.clearElement` on detach. It is a no-op in the Next server renderer. For custom clones, the root also exports
  `useOptimizedEntrySnapshot`, `resolveChildren`/`resolveLoadingFallback`/`resolveErrorFallback`, and
  `OPTIMIZED_ENTRY_HOST_DISPLAY`, plus the `OptimizedEntryTrackingRef`, `OptimizedEntryTrackingAttributes`,
  `OptimizedEntrySnapshot`, and `OptimizedEntryWrapperElement` types.
  source: react-web-sdk#optimized-entry/useOptimizedEntry.ts#useOptimizedEntrySnapshot; react-web-sdk#optimized-entry/optimizedEntryUtils.ts#resolveChildren; react-web-sdk#optimized-entry/optimizedEntryUtils.ts#resolveLoadingLayoutTarget; react-web-sdk#optimized-entry/optimizedEntryUtils.ts#WrapperElement; react-web-sdk#optimized-entry/OptimizedEntry.tsx#OptimizedEntry; react-web-sdk#optimized-entry/optimizedEntryUtils.ts#resolveWrapperAttributes; web-sdk#presentation/OptimizedEntryController.ts#OPTIMIZED_ENTRY_HOST_DISPLAY

## Identifier ownership

| Identifier                              | Owner  | Notes                                                                                              | source                                                                                                                               |
| --------------------------------------- | ------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `ctfl-opt-aid` (profile/anon-id cookie) | SDK    | Browser-readable; the one persistence value the SDK owns                                           | core-sdk#constants.ts#ANONYMOUS_ID_COOKIE; web-sdk#ContentfulOptimization.ts#ContentfulOptimization                                  |
| app consent cookie/record               | reader | Reader names/writes/reads; SDK only reflects what you pass to `setConsent`                         | concept:consent-management-in-the-optimization-sdk-suite; react-web-sdk#hooks/useOptimizationActions.ts#UseOptimizationActionsResult |
| browser env vars (`PUBLIC_*` / bundler) | reader | Match the bundler's browser-var convention (Vite `import.meta.env`, CRA `process.env.REACT_APP_*`) | extern:bundler exposes only its prefixed vars to the browser (Vite import.meta.env, CRA process.env.REACT*APP*\*)                    |

## Events & tracking

- Page events: auto-page trackers emit on navigation; each dedupes consecutive route keys incl.
  Strict Mode double effects. Mount ONE tracker per router tree. React Router / TanStack trackers do
  NOT take `initialPageEvent`; only next-pages / next-app trackers do (React-Web-only Next setups).
  source: react-web-sdk#router/react-router.tsx#ReactRouterAutoPageTracker; react-web-sdk#router/tanstack-router.tsx#TanStackRouterAutoPageTracker; react-web-sdk#router/next-pages.tsx#NextPagesAutoPageTracker; react-web-sdk#router/next-app.tsx#NextAppAutoPageTracker; web-sdk#ContentfulOptimization.ts#trackCurrentPage
- A config-owned provider creates the plain Web runtime, so manual page calls inherit its current
  browser page provider. Built-in React Router, TanStack Router, Next.js Pages Router, and Next.js App
  Router trackers additionally seed page-event properties with their route-derived absolute URL,
  query, search, and path; static `pagePayload` and dynamic `getPagePayload` layers can override that
  seed. Core applies the canonical
  [`campaign-attribution`](../shared/concepts.md#campaign-attribution) behavior to the final page URL.
  source: react-web-sdk#provider/OptimizationProvider.tsx#createOwnedSdkBinding; react-web-sdk#router/react-router.tsx#ReactRouterAutoPageTracker; react-web-sdk#router/tanstack-router.tsx#TanStackRouterAutoPageTracker; react-web-sdk#router/next-pages.tsx#NextPagesAutoPageTracker; react-web-sdk#router/next-app.tsx#useNextAppAutoPageInputs; react-web-sdk#auto-page/pagePayload.ts#buildAutoPagePayload; kb:web/web.md; kb:shared/concepts.md
- `useNextAppAutoPageInputs` derives the current App Router route key and lazy page-payload builder
  from pathname and search state without emitting. In a retained App layout, when Next.js hooks
  transiently replay an older route snapshot that disagrees with `window.location`, the hook keeps
  the last route inputs confirmed by both the hooks and browser. A later route becomes current when
  the hooks and browser location agree. `NextAppAutoPageTracker` consumes those inputs and passes
  them to the shared auto-page emitter for its initial and later page behavior.
  source: react-web-sdk#router/next-app.tsx#useNextAppAutoPageInputs; react-web-sdk#router/next-app.tsx#NextAppAutoPageTracker
- Initial page event is auto-emitted on mount, not only on navigation: the shared emitter
  `useAutoPageEmitter` defaults `initialPageEvent` to `'emit'` and calls `sdk.trackCurrentPage()` in a
  mount effect, so the first route emits its `page` event as soon as the tracker mounts. Trackers that
  do not expose `initialPageEvent` (React Router / TanStack) always emit the initial page; only the
  next-pages / next-app trackers can pass `'skip'` to suppress it. With the `['identify','page']`
  pre-consent allow-list this initial `page` is admitted before any explicit consent call.
  source: react-web-sdk#auto-page/useAutoPageEmitter.ts#useAutoPageEmitter; kb:shared/concepts.md
- Without `beforeInitialPage`, `OptimizationRoot` emits a handoff-owned initial page event only when
  it has a route key and either `buildPagePayload` or `initialPagePayload`. For
  `initialPageEvent: 'skip'`, it can mark the initial route accepted with the initial route key even
  without a payload builder. If `initialPageEvent: 'emit'` lacks a route key or page payload source,
  it warns and skips browser emission.
  source: react-web-sdk#root/OptimizationRoot.tsx#resolveInitialPageEmitterProps; react-web-sdk#root/OptimizationRoot.tsx#shouldWarnMissingInitialPagePayload; react-web-sdk#root/OptimizationRoot.tsx#MissingInitialPagePayloadWarning; react-web-sdk#auto-page/useAutoPageEmitter.ts#useAutoPageEmitter
- A root with `beforeInitialPage` invokes the callback only after its owned runtime is live, once per
  retained root lifetime, with receiver-safe bound `identify`, `screen`, and `track` delegates. It
  awaits only returned work or the watchdog, then reads the latest route and payload builder for one
  direct page attempt. A successfully applied same-route handoff can skip that attempt; a failed
  handoff or changed route emits. After the attempt settles, including rejection or
  `{ accepted: false }`, readiness activates the existing emitter with one non-emitting `skip` mark
  for the attempted route. This root owns the page sequence for its subtree; a separate auto-page
  tracker is a second page owner.
  source: react-web-sdk#before-initial-page/beforeInitialPage.ts#createBeforeInitialPageClient; react-web-sdk#before-initial-page/beforeInitialPage.ts#runBeforeInitialPage; react-web-sdk#root/OptimizationRoot.tsx#BeforeInitialPageSequence; react-web-sdk#auto-page/useAutoPageEmitter.ts#useAutoPageEmitter
- A route change after the direct page attempt starts neither cancels that attempt nor starts a
  competing page attempt. The root settles and marks the captured attempted route before enabling
  later page emission; a route observed only during the in-flight attempt is not emitted, while a
  route change after readiness emits normally.
  source: react-web-sdk#root/OptimizationRoot.tsx#BeforeInitialPageSequence; react-web-sdk#auto-page/useAutoPageEmitter.ts#useAutoPageEmitter
- `getPagePayload` receives `{ context, routeKey, isInitialEmission }`; React Router `context` has
  `pathname`. It returns `AutoPagePayload | undefined`, the argument shape accepted by `sdk.page()`.
  Put application-specific route values under `properties` rather than returning arbitrary
  top-level keys. Payload layers compose in order: router-derived → static `pagePayload` → dynamic
  `getPagePayload`. Each layer deep-merges over the previous one for nested record values; later
  non-record values replace earlier values, and `undefined` layers are skipped.
  source: react-web-sdk#auto-page/types.ts#AutoPageEmissionContext; react-web-sdk#auto-page/types.ts#AutoPagePayloadOptions; react-web-sdk#router/react-router.tsx#ReactRouterAutoPageContext; react-web-sdk#auto-page/pagePayload.ts#buildAutoPagePayload; core-sdk#events/EventBuilder.ts#PageViewBuilderArgs
- Interaction tracking (views/clicks/hovers): on by default with `OptimizedEntry`; opt out per-type
  via `OptimizationRoot` `trackEntryInteraction`; per-entry props `clickable`/`trackViews`/
  `trackClicks`/`trackHovers`; uses RESOLVED entry id. Manual DOM:
  `sdk.tracking.enableElement('views', el, { data })` / `clearElement`.
  source: web-sdk#entry-tracking/EntryInteractionRuntime.ts#EntryInteractionRuntime; web-sdk#entry-tracking/resolveAutoTrackEntryInteractionOptions.ts#EntryInteractionApi; web-sdk#presentation/OptimizedEntryTrackingAttributes.ts#resolveOptimizedEntryTrackingAttributes
- Automatic interaction detectors run only while the corresponding event method is allowed by
  consent/`allowedEventTypes`. Insights delivery also requires a current Optimization profile; when
  no profile exists, the queue warns and drops the interaction instead of emitting it. Therefore a
  missing view/click/hover can mean consent policy, a root/per-entry opt-out, missing tracking
  attributes, or missing profile continuity.
  source: web-sdk#entry-tracking/EntryInteractionRuntime.ts#reconcileInteraction; web-sdk#entry-tracking/EntryInteractionRuntime.ts#isInteractionAllowed; core-sdk#queues/InsightsQueue.ts#send
- Flags: `getFlag(name)` nonreactive reads and `states.flag(name)` reactive reads auto-attempt
  flag-view tracking; explicit/manual replacement is `trackFlagView()` on the live `sdk`. See
  [`../shared/concepts.md`](../shared/concepts.md#custom-flag-views).
  source: core-sdk#CoreStatefulEventEmitter.ts#getFlag; core-sdk#CoreStatefulEventEmitter.ts#getFlagObservable; core-sdk#CoreStatefulEventEmitter.ts#trackFlagView; react-web-sdk#hooks/useOptimization.ts#useOptimizationContext
- Analytics forwarding: subscribe to the live `sdk.states.eventStream` for accepted events and
  `sdk.states.blockedEventStream` for consent-blocked diagnostics; dedupe accepted events by
  `messageId` and clean up subscriptions with `.unsubscribe()`. See
  [`../shared/concepts.md`](../shared/concepts.md#stateful-event-forwarding-streams).
  source: core-sdk#CoreStateful.ts#CoreStates; core-sdk#events/OptimizationEventStreamEvent.ts#OptimizationEventStreamEvent; core-sdk#events/BlockedEvent.ts#BlockedEvent; core-sdk#signals/Observable.ts#Subscription; react-web-sdk#hooks/useOptimization.ts#useOptimizationContext; kb:shared/concepts.md
- `useEventStreamState()` subscribes internally and returns only the latest accepted event payload;
  it has no `.subscribe()` method. Code that needs accepted and blocked diagnostics or forwarding
  subscriptions must obtain a guarded live `sdk` from `useOptimizationContext()`, then subscribe to
  `sdk.states.eventStream` and `sdk.states.blockedEventStream` with cleanup. There is no
  `useBlockedEventStreamState` hook.
  source: react-web-sdk#hooks/useOptimizationState.ts#useEventStreamState; react-web-sdk#hooks/useOptimizationState.ts#useObservableState; react-web-sdk#hooks/useOptimization.ts#useOptimizationContext; core-sdk#CoreStateful.ts#CoreStates

## Consent & persistence

- Model: see [`../shared/concepts.md`](../shared/concepts.md#consent--persistence). Two axes
  `consent` / `persistenceConsent`. Default pre-consent allow-list = `['identify','page']`; other
  events blocked until consent. source: web-sdk#constants.ts#DEFAULT_WEB_ALLOWED_EVENT_TYPES
- `setConsent(true|false)` sets both axes; object form `setConsent({ events, persistence })` when
  they differ (SDK method `consent(accept)`, `accept: ConsentInput`).
  source: react-web-sdk#hooks/useOptimizationActions.ts#UseOptimizationActionsResult; core-sdk#CoreStateful.ts#consent; core-sdk#consent/Consent.ts#ConsentInput
- `identifyUser({ userId, traits })`; `resetUser()` preserves consent (does not touch consent/
  persistence signals) and clears profile + selected optimizations + route dedupe. Clear your own
  consent record separately on withdrawal (SDK methods `identify` / `reset`).
  source: react-web-sdk#hooks/useOptimizationActions.ts#UseOptimizationActionsResult; core-sdk#CoreStatefulEventEmitter.ts#identify; core-sdk#CoreStateful.ts#reset; web-sdk#ContentfulOptimization.ts#reset

## Version / runtime quirks

- Browser-only: no server first paint; the SDK is **not ready on first render** (created after React
  commits, then queries the Experience API). Readiness/loading/error is first-class.
  source: react-web-sdk#provider/OptimizationProvider.tsx#OptimizationProvider
- Injected-SDK path (`OptimizationProvider sdk={optimization}`): `injectedSdkBacksInitialRender`
  ⇒ with an injected `sdk` and no `handoff`, children render against the LIVE injected SDK from the
  first render; `onStatesReady` alone adds NO snapshot phase. Supplying `handoff` routes the injected
  path through the read-only snapshot, then hydrates the live SDK with `hydrateOptimizationHandoff`.
  Provider always renders children (never withheld/unmounted). The provider does NOT `destroy()` an
  instance it did not create (`ownsInstance:false`).
  source: react-web-sdk#provider/OptimizationProvider.tsx#injectedSdkBacksInitialRender; react-web-sdk#provider/OptimizationProvider.tsx#initializeServerOptimizationState; web-sdk#handoff.ts#hydrateOptimizationHandoff; web-sdk#presentation/optimizationRootRuntime.ts#OptimizationRootSdkBinding; web-sdk#presentation/optimizationRootRuntime.ts#disposeOptimizationRootSdkBinding
- Owned/config `OptimizationRoot` path always seeds a snapshot runtime initially.
  source: react-web-sdk#provider/OptimizationProvider.tsx#createInitialRuntime; web-sdk#runtime.ts#createWebSnapshotRuntime
- Handoff-backed initial render validates cache safety before the snapshot runtime consumes
  `handoff.state`; unsafe public/static handoffs with profile state throw before provider children
  render.
  source: react-web-sdk#provider/OptimizationProvider.tsx#createInitialRuntime; core-sdk#handoff.ts#assertOptimizationCacheSafety
- Live updates precedence: preview panel open → per-entry `liveUpdates` → root `liveUpdates` →
  default. The default retains the first committed presentation for the same baseline entry ID.
  Effective live updates accept later defined selections; `[]` resolves baseline content and
  matching baseline tracking. `undefined`, pending state, and failure state do not blank committed
  content or restore loading.
  source: web-sdk#presentation/OptimizedEntryController.ts#OptimizedEntryController; web-sdk#presentation/OptimizedEntryControllerPredicates.ts#resolveShouldLiveUpdate; react-web-sdk#optimized-entry/useOptimizedEntry.ts#useOptimizedEntrySnapshot
- Preview panel is a separate published package `@contentful/optimization-web-preview-panel` (NOT
  part of `@contentful/optimization-react-web`); `attachOptimizationPreviewPanel` is its DEFAULT
  export, called imperatively (e.g. in an effect / dynamic import) with
  `{ contentful?, entries?, optimization?, nonce? }` — pass a `contentful.js` client as `contentful`,
  `nonce` for a CSP style nonce; `optimization` defaults to `window.contentfulOptimization` (the
  React-Web root's owned instance registers there). Requires `contentful` or pre-fetched `entries`.
  When using `useOptimizationContext`, wait for `isLive === true` before passing `sdk`: the initial
  owned-root value is a read-only snapshot runtime, while the attachment requires the initialized
  Web SDK and its preview bridge. `entries`, when supplied, is used instead of fetching through
  `contentful`.
  source: react-web-sdk#provider/OptimizationProvider.tsx#OptimizationProvider; preview-panel#attachOptimizationPreviewPanel.ts#attachOptimizationPreviewPanel; preview-panel#attachOptimizationPreviewPanel.ts#attachOptimizationPreviewPanelToSdk; preview-panel#attachOptimizationPreviewPanel.ts#AttachOptimizationPreviewPanelArgs
- Preview overrides force audiences, variants, and inline-variable flag values by mutating
  stateful SDK signals from an API baseline; panel-open state forces optimized entries to
  live-update. See [`../shared/concepts.md`](../shared/concepts.md#preview-overrides).
  source: preview-panel#attachOptimizationPreviewPanel.ts#attachOptimizationPreviewPanelToSdk; core-sdk#preview-support/PreviewOverrideManager.ts#setVariantOverride; core-sdk#preview-support/applyChangeOverrides.ts#applyChangeOverrides; react-web-sdk#provider/LiveUpdatesProvider.tsx#LiveUpdatesProvider
- `locale` prop change updates the SDK's Experience/event locale; the app still refetches Contentful
  and re-emits page events itself.
  source: react-web-sdk#provider/OptimizationProvider.tsx#OptimizationProvider; core-sdk#CoreStateful.ts#setLocale

## Failure & fallback behavior

- Baseline fallback when event policy produced no selections / no variant / unresolved links /
  all-locale payloads: see
  [`../shared/concepts.md`](../shared/concepts.md#baseline-fallback).
  source: react-web-sdk#optimized-entry/OptimizedEntry.tsx#OptimizedEntry; concept:entry-personalization-and-variant-resolution
- A callback throw, returned-work rejection, or watchdog expiry is reported through `onError` when
  supplied and logged otherwise. While the root remains mounted on the same runtime, the direct page
  is still attempted. A throwing `onError` and page rejection are caught and logged; page rejection
  and `{ accepted: false }` both release readiness. The watchdog does not cancel callback work or
  requests, and fire-and-forget work is not awaited. If the root unmounts or its live owned runtime
  is no longer current, this sequence suppresses only unsent local page/readiness continuation; it
  does not cancel callback or page work it already started.
  source: react-web-sdk#before-initial-page/beforeInitialPage.ts#runBeforeInitialPage; react-web-sdk#root/OptimizationRoot.tsx#BeforeInitialPageSequence
- If owned SDK construction succeeds but initial handoff hydration fails, the provider retains the
  live runtime and publishes the error. A root with `beforeInitialPage` treats that handoff as
  unapplied and uses an emitting direct page attempt. This retention applies only to the
  owned-runtime path.
  source: react-web-sdk#provider/OptimizationProvider.tsx#initializeServerOptimizationState; react-web-sdk#provider/OptimizationProvider.tsx#OptimizationProvider; react-web-sdk#root/OptimizationRoot.tsx#BeforeInitialPageSequence
- On SDK **initialization failure**, `useOptimizationContext().error` is set; `OptimizedEntry`
  throws rather than rendering baseline, so it must render under an ancestor that handles `error`
  (an unguarded subtree crashes).
  source: react-web-sdk#context/OptimizationContext.tsx#OptimizationContextValue; react-web-sdk#hooks/useOptimization.ts#useOptimization
- Storage-write failure ⇒ SDK continues with in-memory state.
  source: web-sdk#storage/LocalStore.ts#LocalStore
- **Managed fetch failure:** when an ID or slug source rejects, the
  source snapshot carries `error`; `onEntryError(error)` fires and `errorFallback` renders. Distinct
  from baseline fallback (which is for resolution outcomes on a present entry).
  source: core-sdk#OptimizedEntrySourceController.ts#OptimizedEntrySourceSnapshot; react-web-sdk#optimized-entry/OptimizedEntry.tsx#OptimizedEntrySourceProps
