<p align="center">
  <a href="https://www.contentful.com/developers/docs/personalization/">
    <img alt="Contentful Logo" title="Contentful" src="../../../../contentful-icon.png" width="150">
  </a>
</p>

<h1 align="center">Contentful Personalization & Analytics</h1>

<h3 align="center">Optimization React Web SDK</h3>

<div align="center">

[Guides](https://contentful.github.io/optimization/documents/Documentation.Guides.html) ·
[Reference](https://contentful.github.io/optimization) · [Contributing](../../../../CONTRIBUTING.md)

</div>

The Optimization React Web SDK provides React providers, hooks, router adapters, and entry-rendering
primitives on top of the [Optimization Web SDK](../../web-sdk/README.md). Use it when a React
browser application must not manage the lower-level Web SDK instance, state subscriptions, entry
resolution, and route tracking by hand.

If you are integrating a React application, start with [Getting Started](#getting-started), then use
[Integrating the Optimization React Web SDK in a React app](https://contentful.github.io/optimization/documents/Documentation.Guides.integrating-the-react-web-sdk-in-a-react-app.html)
for the step-by-step flow. This README keeps the package orientation and common setup options close
at hand; generated [reference documentation](https://contentful.github.io/optimization) remains the
source of truth for exported API signatures.

> [!IMPORTANT]
>
> Upgrading from v1? Follow the
> [v1-to-v2 migration guide](https://contentful.github.io/optimization/documents/Documentation.Guides.migrating-optimization-sdk-packages-from-v1-to-v2.html)
> before changing package versions.

<details>
  <summary>Table of Contents</summary>
<!-- mtoc-start -->

- [Getting started](#getting-started)
- [When to use this package](#when-to-use-this-package)
- [Common configuration](#common-configuration)
- [Core workflows](#core-workflows)
  - [Consent](#consent)
  - [Provider and hook access](#provider-and-hook-access)
  - [Provider-managed state subscriptions](#provider-managed-state-subscriptions)
  - [Work before the initial page decision](#work-before-the-initial-page-decision)
  - [Analytics-only handoff](#analytics-only-handoff)
  - [OptimizedEntry](#optimizedentry)
  - [Entry interaction tracking](#entry-interaction-tracking)
  - [Router page events](#router-page-events)
  - [Live updates and preview](#live-updates-and-preview)
  - [Web Components](#web-components)
- [Development harness](#development-harness)
- [Related](#related)

<!-- mtoc-end -->
</details>

## Getting started

Install using an NPM-compatible package manager, pnpm for example:

```sh
pnpm install @contentful/optimization-react-web
```

Add `contentful` too when `OptimizationRoot` will use your app-owned `contentful.js` client for
managed entry fetching.

React and React DOM are application-owned peer dependencies. The SDK uses the React runtime already
installed by your app instead of installing its own copy.

Mount `OptimizationRoot` once near the root of your React application:

```tsx
import { OptimizationRoot } from '@contentful/optimization-react-web'

function App() {
  return (
    <OptimizationRoot spaceId="your-space-id" environment="master">
      <YourApp />
    </OptimizationRoot>
  )
}
```

For a single-locale app that fetches Contentful entries, pass the application locale to the SDK when
Experience API responses and events need to use the same language:

```tsx
<OptimizationRoot spaceId="your-space-id" environment="master" locale="en-US">
  <YourApp />
</OptimizationRoot>
```

## When to use this package

Use `@contentful/optimization-react-web` for React browser applications that need provider-based SDK
initialization, hooks, router page tracking, optimized entry rendering, automatic interaction
tracking, and live update semantics. Use the lower-level Web SDK directly for non-React integrations
or custom framework adapters.

## Common configuration

`OptimizationRoot` accepts most Web SDK configuration props directly and adds React-specific props
such as `liveUpdates`, `onStatesReady`, `handoff`, and `hydration`. The Web SDK
`autoTrackEntryInteraction` option is exposed as the React `trackEntryInteraction` prop.

| Prop                     | Required? | Default                                       | Description                                                                |
| ------------------------ | --------- | --------------------------------------------- | -------------------------------------------------------------------------- |
| `spaceId`                | Yes       | N/A                                           | Contentful Space identifier used for Experience and Insights API requests  |
| `environment`            | No        | `'master'`                                    | Contentful environment identifier for Experience and Insights API requests |
| `api`                    | No        | Web SDK defaults                              | Experience API and Insights API endpoint and request options               |
| `app`                    | No        | `undefined`                                   | Application metadata attached to outgoing event context                    |
| `contentful`             | No        | `undefined`                                   | App-owned `contentful.js` client, default query, and cache                 |
| `locale`                 | No        | `undefined`                                   | SDK Experience API and default event locale                                |
| `defaults`               | No        | `undefined`                                   | Configuration/default state such as consent or persistence consent         |
| `handoff`                | No        | `undefined`                                   | Server, static, or edge Optimization handoff to hydrate                    |
| `hydration`              | No        | `handoff?.hydration`                          | Content hydration presentation mode for optimized entries                  |
| `prefetchManagedEntries` | No        | `undefined`                                   | Managed entry descriptors to warm after the live SDK is ready              |
| `allowedEventTypes`      | No        | `['identify', 'page']`                        | Event types allowed before consent is explicitly set                       |
| `trackEntryInteraction`  | No        | `{ views: true, clicks: true, hovers: true }` | Automatic entry interaction tracking for `OptimizedEntry` elements         |
| `cookie`                 | No        | `{ domain: undefined, expires: 365 }`         | Anonymous ID cookie settings inherited from the Web SDK                    |
| `beforeInitialPage`      | No        | `undefined`                                   | Owned-root callback that completes before the initial page decision        |
| `liveUpdates`            | No        | `false`                                       | Whether `OptimizedEntry` components react continuously to SDK state        |
| `onStatesReady`          | No        | `undefined`                                   | Provider-managed app-level state subscription hook                         |
| `queuePolicy`            | No        | SDK defaults                                  | Flush retry behavior and offline queue bounds                              |
| `logLevel`               | No        | `'error'`                                     | Minimum log level for the default console sink                             |
| `onEventBlocked`         | No        | `undefined`                                   | Callback invoked when consent or guard logic blocks an event               |

Use `OptimizationProvider` directly when an application or framework adapter needs direct provider
control, including integrations that supply an SDK instance. Use it instead of `OptimizationRoot`,
not inside `OptimizationRoot`: the root already composes the provider and live-updates provider.
Nesting providers can create a second owned SDK instance or shadow the root context, including
handoff entries.

```tsx
<OptimizationProvider sdk={optimization}>
  <YourApp />
</OptimizationProvider>
```

Injected SDK instances render children on the initial render. When `handoff` is provided, that
initial render uses a snapshot runtime while provider setup hydrates the injected SDK. The provider
still leaves SDK teardown to the owner that created the instance.

For server-to-browser state handoff, pass the server, static, or edge `OptimizationHandoff` through
`handoff` on `OptimizationRoot` or `OptimizationProvider`. Pass `hydration` on the same component
when the route needs to override the handoff's content presentation mode. Keep `defaults` for
configuration or default state such as consent policy:

```tsx
<OptimizationRoot
  spaceId="your-space-id"
  defaults={{ consent: true }}
  environment="master"
  handoff={handoff}
>
  <YourApp />
</OptimizationRoot>
```

Pass `api.location` through the normal `OptimizationRoot` or owned `OptimizationProvider`
configuration:

```tsx
<OptimizationRoot spaceId="your-space-id" api={{ location: { countryCode: 'DE', city: 'Berlin' } }}>
  <YourApp />
</OptimizationRoot>
```

For an injected SDK, configure `api.location` when constructing that SDK. Location is
initialization-scoped, not a reactive prop. Event `context.location` takes precedence over matching
request fields. An empty `api.location: {}` supplies an explicit empty default instead of API
geolocation; it does not clear an existing profile location or lock location across later requests.
See
[Location inputs and profile updates](https://contentful.github.io/optimization/documents/Documentation.Concepts.Profile_synchronization_between_client_and_server.html#location-inputs-and-profile-updates).

For every Web SDK option that passes through this package, use the
[Web SDK README](../../web-sdk/README.md#common-configuration) and generated
[reference documentation](https://contentful.github.io/optimization).

Choose the application Contentful locale in your router, i18n layer, or app configuration. Pass that
value directly to Contentful CDA requests, and pass the same value to the provider `locale` prop
when Experience API responses and event context need to use the same language. See
[Locale handling in the Optimization SDK Suite](https://contentful.github.io/optimization/documents/Documentation.Concepts.Locale_handling_in_the_Optimization_SDK_Suite.html)
for the full locale model.

For SDK instances created from provider/root configuration, changing the `locale` prop calls
`sdk.setLocale()` after initialization while the rest of the SDK config remains
initialization-scoped. Locale updates do not fetch content or refresh profile state; trigger your
app's normal `page()`, `identify()`, route loader, or CDA fetch flow when localized data needs to
change.

## Core workflows

### Consent

Consent policy remains application-owned. For default-on application policies that do not render an
end-user consent UI, seed accepted consent on `OptimizationRoot`:

```tsx
<OptimizationRoot spaceId="your-space-id" defaults={{ consent: true }}>
  <YourApp />
</OptimizationRoot>
```

When application policy depends on user choice, leave `defaults.consent` unset and call
`setConsent()` from `useOptimizationActions()` in the relevant control:

```tsx
import { useOptimizationActions } from '@contentful/optimization-react-web'

function ConsentButton() {
  const { setConsent } = useOptimizationActions()
  return <button onClick={() => setConsent(true)}>Accept</button>
}
```

Boolean consent calls control both event emission and durable profile-continuity persistence by
default. Use `sdk.consent({ events: true, persistence: false })` when events are allowed but
continuity needs to stay session-only. For cross-SDK consent guidance, see
[Consent management in the Optimization SDK Suite](../../../../documentation/concepts/consent-management-in-the-optimization-sdk-suite.md).

### Provider and hook access

`OptimizationRoot` owns the Web SDK lifecycle. Provider-owned initialization runs after React
commit, outside render. Children render against an initial snapshot runtime, then a layout-effect
setup initializes the live SDK before the first visible paint in normal browser rendering.
Optimized-entry hooks also attach their controller listener, adopt current options, and connect
during the layout phase so loading or committed content settles before paint. With
`hydration="preserve-server"`, server-rendered content remains continuously visible while the entry
adopts live SDK state; this uses the existing root and entry APIs.

Use the dedicated React SDK action hooks when components need common Optimization actions:

```tsx
import { useOptimizationActions } from '@contentful/optimization-react-web'

function ProductCta() {
  const { trackEvent } = useOptimizationActions()

  return <button onClick={() => trackEvent({ event: 'purchase' })}>Buy now</button>
}
```

Use `useOptimization()` when a component needs direct access to the SDK instance itself, and prefer
`useOptimizationActions()` when a component wants destructurable action methods such as
`trackEvent()`, `identifyUser()`, `trackPageView()`, `trackScreen()`, `flushEvents()`,
`resetUser()`, or `setConsent()`.

Use dedicated state hooks such as `useConsentState()`, `useProfileState()`, and
`useSelectedOptimizationsState()` when components need to render current SDK state. Prefer those
hooks over subscribing to `sdk.states.*` directly from component effects.

Use `useEntryResolver()` when a component needs manual entry resolution without the `OptimizedEntry`
wrapper:

`useOptimization()` returns the SDK instance itself. Keep that instance in a variable and call
methods from it. Do not destructure SDK methods from the returned value because those methods rely
on the instance `this` binding.

```tsx
import { useOptimization } from '@contentful/optimization-react-web'

function ProductCta() {
  const optimization = useOptimization()

  return <button onClick={() => optimization.track({ event: 'purchase' })}>Buy now</button>
}
```

The direct SDK surface also exposes manual interaction calls such as `trackView()`, `trackClick()`,
`trackHover()`, and `trackFlagView()`.

```tsx
// Avoid destructuring SDK methods; this loses the instance binding.
const { track } = useOptimization()
```

```tsx
import { useEntryResolver } from '@contentful/optimization-react-web'

function HeroEntry({ baselineEntry }) {
  const { resolveEntryData } = useEntryResolver()
  const resolvedData = resolveEntryData(baselineEntry)

  if (resolvedData.isEmptyVariant) return null
  return <HeroCard entry={resolvedData.entry} />
}
```

`resolveEntry()` remains available when code needs only the resolved entry. It does not expose
empty-variant state, so use `resolveEntryData()` or `resolveOptimizedEntry()` for rendering
decisions.

For manual entries, fetch Contentful entries in the app layer with one CDA locale before passing
them to `baselineEntry` surfaces. For managed fetching, use `entryId` with optional `entryQuery`, or
pass a `managedEntry` object with `contentType`, `slug`, optional `slugField`, and optional
`entryQuery`. `slugField` defaults to `slug`. Do not pass all-locale CDA responses from
`withAllLocales` or `locale=*`; these APIs expect direct single-locale field values. See
[Entry optimization and variant resolution](https://contentful.github.io/optimization/documents/Documentation.Concepts.Entry_personalization_and_variant_resolution.html#single-locale-cda-entry-contract)
for the entry contract and
[Locale handling in the Optimization SDK Suite](https://contentful.github.io/optimization/documents/Documentation.Concepts.Locale_handling_in_the_Optimization_SDK_Suite.html)
for the broader locale model.

For optimized entry content, prefer the `OptimizedEntry` render context and pass `getMergeTagValue`
into the child renderer:

```tsx
import { OptimizedEntry } from '@contentful/optimization-react-web'

function HeroEntry({ baselineEntry }) {
  return (
    <OptimizedEntry baselineEntry={baselineEntry}>
      {(resolvedEntry, { getMergeTagValue }) => (
        <HeroCard entry={resolvedEntry} getMergeTagValue={getMergeTagValue} />
      )}
    </OptimizedEntry>
  )
}
```

Use `useMergeTagResolver()` for components that resolve merge tags outside an `OptimizedEntry`
render prop.

If a merge tag references localized profile fields such as `location.city` or `location.country`,
its resolved value follows the localized profile values returned by the Experience API.

### Provider-managed state subscriptions

Use `onStatesReady` when application code needs to subscribe to SDK state as part of provider
initialization. This avoids coordinating with `window.contentfulOptimization`, which might not exist
yet when application code runs or might have already emitted data by the time a later effect
subscribes.

```tsx
<OptimizationRoot
  spaceId="your-space-id"
  onStatesReady={(states) => {
    const subscriptions = [
      states.eventStream.subscribe((event) => {
        if (event) devToolsPanel.logEvent(event)
      }),
      states.blockedEventStream.subscribe((blocked) => {
        if (blocked) devToolsPanel.logBlockedEvent(blocked)
      }),
    ]

    return () => {
      subscriptions.forEach((subscription) => subscription.unsubscribe())
    }
  }}
>
  <YourApp />
</OptimizationRoot>
```

The callback receives only `sdk.states`. It runs when layout-effect provider setup initializes the
live state surface. Initial children can already render against a snapshot runtime, and
subscriptions can still observe events emitted by child effects such as router page tracking. For
component-local UI state, keep using hooks and React effects under the provider.

### Work before the initial page decision

Use `beforeInitialPage` on an owned `OptimizationRoot` when browser identity or custom Experience
event work must finish before that root's initial page decision. The initial page decision is the
root's one choice to send the first browser page event or skip it because an applied handoff already
owns that route. After the root's live owned runtime exists, the callback receives receiver-safe
`identify`, `screen`, and `track` methods, so you can destructure and call them without losing the
SDK receiver:

```tsx
<OptimizationRoot
  spaceId="your-space-id"
  environment="master"
  routeKey={routeKey}
  buildPagePayload={() => ({ properties: { route: routeKey } })}
  beforeInitialPage={{
    run: async ({ identify }) => {
      await identify({ userId: visitor.id })
    },
    onError: reportBeforeInitialPageError,
  }}
>
  <YourApp />
</OptimizationRoot>
```

A root with `beforeInitialPage` requires `routeKey` and lazy `buildPagePayload`, and it does not
accept `initialPagePayload`. The app owns `routeKey` as the stable identity of the current route and
owns `buildPagePayload` as a lazy read of current page data. The root awaits the work returned by
`run` or its watchdog, reads the latest route and payload builder for one direct page attempt,
activates the existing page emitter with a non-emitting initial `skip` mark for the attempted route,
and emits normally for later route changes. A successfully applied same-route handoff can make the
direct page decision a `skip`; otherwise, the direct page attempt uses `emit`.

This root is the sole page owner for its subtree. Do not also mount a React Router, TanStack Router,
Next.js App Router, or Next.js Pages Router automatic page tracker. Omit `beforeInitialPage` when a
separate router tracker owns page events. The option is available only to the owned content root;
`OptimizationProvider`, injected providers, and `OptimizationAnalyticsRoot` do not accept it.

When `maxWaitMs` is omitted, it defaults to 3,000 ms. It accepts positive finite values. `0`,
negative values, `NaN`, `Infinity`, and `-Infinity` synchronously throw
`TypeError('beforeInitialPage.maxWaitMs must be a positive finite number.')` before the provider,
callback, page, or `onError` runs.

The sequence is best-effort. Return every promise or thenable that must finish before page;
fire-and-forget work continues as later activity. Callback rejection or watchdog expiry is reported
through `onError` when supplied. While the root remains mounted and the same live owned runtime is
current, the page is still attempted. The watchdog stops waiting but does not cancel callback code
or an in-flight request. If the root unmounts or its runtime is replaced, only unsent local page and
readiness continuation is suppressed.

A route change after the direct page attempt starts neither cancels that attempt nor starts a
competing attempt. The root settles and marks the captured attempted route before enabling later
page emission. A route observed only during the in-flight attempt is not emitted; a route change
after readiness emits normally. The existing optimized-entry deadline can commit baseline content
first, and with default `liveUpdates={false}`, that fallback remains frozen after the
before-initial-page work later succeeds.

### Analytics-only handoff

Use `OptimizationAnalyticsRoot` when a route already rendered optimized content on the server,
during static generation, ISR, or at the edge, and the browser only needs to hydrate analytics, page
tracking, and entry interaction tracking. The handoff must use `hydration: 'analytics-only'`;
content-capable handoffs still belong on `OptimizationRoot` or `OptimizationProvider`.

```tsx
import { OptimizationAnalyticsRoot } from '@contentful/optimization-react-web'

function App({ handoff, routeKey }) {
  return (
    <OptimizationAnalyticsRoot
      spaceId="your-space-id"
      environment="master"
      handoff={handoff}
      routeKey={routeKey}
    >
      <YourApp />
    </OptimizationAnalyticsRoot>
  )
}
```

Pass `initialPagePayload` or `buildPagePayload` when an initial browser page event needs route
payload fields beyond the default route identity.

### OptimizedEntry

`OptimizedEntry` fetches a Contentful entry by ID or by a `managedEntry` descriptor when the root
SDK is configured with `contentful: { client }`, then renders the selected variant or baseline.
`baselineEntry` remains supported for the manual path:

```tsx
import { OptimizedEntry } from '@contentful/optimization-react-web'

function HeroEntry({ baselineEntry }) {
  return (
    <OptimizedEntry baselineEntry={baselineEntry}>
      {(resolvedEntry, { getMergeTagValue }) => (
        <HeroCard entry={resolvedEntry} getMergeTagValue={getMergeTagValue} />
      )}
    </OptimizedEntry>
  )
}
```

To model baseline and variant entries with different content types, see
[Entry optimization and variant resolution](../../../../documentation/concepts/entry-personalization-and-variant-resolution.md).

When `OptimizationRoot` uses a Web SDK configured with `contentful: { client }`, React entry
surfaces can fetch by content type and slug through `managedEntry`. `slugField` is optional when the
field is named `slug`:

```tsx
function HeroEntry() {
  return (
    <OptimizedEntry
      managedEntry={{
        contentType: 'page',
        slug: 'home',
        entryQuery: { locale: 'en-US' },
      }}
      loadingFallback={() => <HeroSkeleton />}
      errorFallback={() => <HeroFallback />}
    >
      {(resolvedEntry) => <HeroCard entry={resolvedEntry} />}
    </OptimizedEntry>
  )
}
```

Use `prefetchManagedEntries` on `OptimizationRoot` or `OptimizationProvider` to warm the client-side
managed entry cache after the live SDK is ready. For SSR handoff, put `ManagedEntryHandoff[]` values
in `handoff.entries`; `prefetchManagedEntries(runtime, descriptors)` returns that shape when the
runtime is available on the server. Slug handoffs nest the normalized descriptor under
`managedEntry` and retain the fetched entry's `sys.id` in `entryId`, so matching browser slug
sources hydrate without another fetch.

Hooks use the same managed entry source:

```tsx
import { useOptimizedEntry } from '@contentful/optimization-react-web'

function HeroEntry() {
  const { entry, error, isLoading } = useOptimizedEntry({
    managedEntry: {
      contentType: 'page',
      slug: 'home',
      entryQuery: { locale: 'en-US' },
    },
  })

  if (isLoading) return <HeroSkeleton />
  if (error || !entry) return <HeroFallback />
  return <HeroCard entry={entry} />
}
```

`baselineEntry` remains supported and takes the manual path. Use `onEntryError` when application
code needs to log or report managed CDA failures. Use `errorFallback` on `OptimizedEntry` to render
fallback UI for managed CDA failures. Use `onEntryResolved`, the render prop metadata, or the hook's
`metadata` and `isResolved` fields when application code needs the baseline ID, resolved entry ID,
or optimization context after tracking attributes are ready. Successful slug lookups report and
track the fetched entry's `sys.id`, not the slug.

Use `loadingFallback`, direct children, wrapper props, and nested composition patterns when needed.
For optimized entries, the loading phase begins immediately while optimization is unresolved. If the
state is still unresolved after 5 seconds, the component reveals baseline content so loading does
not persist forever. Without a custom `loadingFallback`, the wrapper preserves layout by hiding the
baseline until that timeout elapses. That baseline is the first content shown for its baseline entry
ID, so later pending or failed state cannot restore loading. The React Web guide covers those
variants in context.

### Entry interaction tracking

`OptimizedEntry` emits the Web SDK's `data-ctfl-*` tracking attributes for resolved entries. The
root config observes views, clicks, and hovers by default; pass `false` for any interaction type
that your application does not want to observe:

```tsx
<OptimizationRoot spaceId="your-space-id" trackEntryInteraction={{ hovers: false }}>
  <YourApp />
</OptimizationRoot>
```

Use `OptimizedEntry` props to configure Web SDK entry-tracking attributes without setting
`data-ctfl-*` metadata manually:

```tsx
<OptimizedEntry baselineEntry={entry} clickable trackHovers={false}>
  {(resolvedEntry) => <HeroCard entry={resolvedEntry} />}
</OptimizedEntry>
```

`OptimizedEntry` derives entry ID, baseline ID, optimization ID, optimization context ID, sticky
state, variant index, and duplication scope from the resolved entry state. View and hover timing use
the Web SDK's fixed thresholds and intervals.

By default the wrapper is a `div` with `display: contents`, so it adds no layout box. Use `as` to
choose any other non-void intrinsic element. When you choose an element for its semantics, such as
`li`, `ul`, `nav`, table parts, or headings, also pass `displayContents={false}` so it keeps its
default display and accessibility semantics:

```tsx
<ul>
  <OptimizedEntry baselineEntry={entry} as="li" displayContents={false}>
    {(resolvedEntry) => <CardContent entry={resolvedEntry} />}
  </OptimizedEntry>
</ul>
```

Keep the default for plain `div` or `span` wrappers.

Use `wrapperProps` to put attributes such as `className`, `id`, `style`, `aria-*`, and `data-*` on the
wrapper. They apply while loading, on the error fallback, and when resolved. A `style` is merged after
`display: contents`, so it can override `display`, but the loading `visibility: hidden` always wins.
Do not set `data-ctfl-*` attributes; they are reserved for tracking:

```tsx
<OptimizedEntry baselineEntry={entry} wrapperProps={{ className: 'card', id: 'hero' }}>
  {(resolvedEntry) => <CardContent entry={resolvedEntry} />}
</OptimizedEntry>
```

While loading, content is hidden inside a `span` or `div` chosen from the wrapper. For wrappers that
reject both, such as `ul`, `table`, or `select`, set `loadingAs` to a valid child element, or pass
`loadingAs={false}` to hide the wrapper itself:

```tsx
<OptimizedEntry baselineEntry={entry} as="ul" loadingAs="li" displayContents={false}>
  {(resolvedEntry) => <CardContent entry={resolvedEntry} />}
</OptimizedEntry>
```

To stay in `OptimizedEntry` without a wrapper element, pass `as={false}` and spread the render
context's `trackingAttributes` onto your own element. Without a wrapper there is nothing to hide
while loading, so the baseline is withheld until the 5-second reveal timeout and only
`loadingFallback` renders before then. An empty variant renders nothing and is not tracked.
`trackingAttributes` is empty when a wrapper is present, so spreading it never double-tracks:

```tsx
<OptimizedEntry baselineEntry={entry} as={false} loadingFallback={<CardSkeleton />}>
  {(resolvedEntry, { trackingAttributes }) => (
    <article {...trackingAttributes}>
      <CardContent entry={resolvedEntry} />
    </article>
  )}
</OptimizedEntry>
```

For analytics-only use, `useOptimizedEntry` also returns `trackingAttributes` and
`isEmptyVariant`. Spread `trackingAttributes` onto the element you render, or onto a component that
forwards `data-*` props to a DOM element. They are empty until the entry is resolved. The hook
accepts `clickable`, `trackClicks`, `trackHovers`, and `trackViews` to shape them, and it does not
apply `OptimizedEntry`'s nested-duplicate guard or loading-state layout handling:

```tsx
function Card({ baselineEntry }) {
  const { entry, isEmptyVariant, trackingAttributes } = useOptimizedEntry({ baselineEntry })

  if (isEmptyVariant) return null
  return (
    <article {...trackingAttributes}>
      <CardContent entry={entry} />
    </article>
  )
}
```

To track your own element without `data-*` attributes, attach `trackingRef` instead. It is returned
by `useOptimizedEntry` and is also in the `OptimizedEntry` render context when `as={false}`. The ref
registers views, clicks, and hovers through `tracking.enableElement(...)` and clears them on unmount.
Manual registration is independent of automatic tracking settings, so each interaction is tracked
unless you set its `trackViews`, `trackClicks`, or `trackHovers` option to `false`. Pass `clickable`
to count clicks on a non-semantic element. The ref does nothing until the entry resolves.

```tsx
function Card({ baselineEntry }) {
  const { entry, isEmptyVariant, trackingRef } = useOptimizedEntry({ baselineEntry })

  if (isEmptyVariant) return null
  return (
    <article ref={trackingRef}>
      <CardContent entry={entry} />
    </article>
  )
}
```

`trackingRef` is a no-op during server rendering. Use `sdk.tracking.enableElement(...)` from
`useOptimization()` for other manual element overrides.

To build your own `OptimizedEntry`-style component, `useOptimizedEntry` also returns
`loadingPresentation` (the SDK's loading and reveal decisions) and accepts `hasCustomLoadingFallback`
and `targetDisplay` to shape it. The package also exports
`useOptimizedEntrySnapshot` for the controller-backed state without managed fetching,
`resolveChildren`, `resolveLoadingFallback`, and `resolveErrorFallback` for the render-prop and
fallback handling, and `OPTIMIZED_ENTRY_HOST_DISPLAY` for the wrapper's `display: contents` value.
The `OptimizedEntryTrackingRef`, `OptimizedEntryTrackingAttributes`, `OptimizedEntrySnapshot`, and
`OptimizedEntryWrapperElement` types are exported alongside them.

### Router page events

Router adapters emit `page()` events for supported client-side routers:

| Router             | Import path                                                 | Mounting rule                                                        |
| ------------------ | ----------------------------------------------------------- | -------------------------------------------------------------------- |
| React Router       | `@contentful/optimization-react-web/router/react-router`    | Mount under a React Router data router and inside `OptimizationRoot` |
| Next.js Pages      | `@contentful/optimization-react-web/router/next-pages`      | Mount once in `pages/_app.tsx` inside `OptimizationRoot`             |
| Next.js App Router | `@contentful/optimization-react-web/router/next-app`        | Mount in `app/layout.tsx` inside `OptimizationRoot`                  |
| TanStack Router    | `@contentful/optimization-react-web/router/tanstack-router` | Mount under the TanStack router tree and inside `OptimizationRoot`   |

The `next-pages` tracker remains available for low-level Pages Router wiring. For full Next.js Pages
Router SSR setup with `getServerSideProps`, request handoff, and anonymous ID cookie writes,
prefer the
[`@contentful/optimization-nextjs/pages-router`](../nextjs-sdk/README.md#pages-router-setup) adapter
path.

All adapters support static and dynamic page payload enrichment. See the
[React Web integration guide](https://contentful.github.io/optimization/documents/Documentation.Guides.integrating-the-react-web-sdk-in-a-react-app.html#5-emit-page-events-with-supported-router-adapters)
for router-specific examples.

### Live updates and preview

`liveUpdates` defaults to `false`, so optimized entries keep the first content shown for their
baseline entry ID. Set
`liveUpdates` globally or per `OptimizedEntry` when entries must react to profile, flag, or preview
changes:

```tsx
<OptimizationRoot spaceId="your-space-id" liveUpdates={true}>
  <OptimizedEntry baselineEntry={entry} liveUpdates={false}>
    {(resolvedEntry) => <Card entry={resolvedEntry} />}
  </OptimizedEntry>
</OptimizationRoot>
```

The browser preview panel is provided by
[`@contentful/optimization-web-preview-panel`](../../preview-panel/README.md). When the panel is
open, live updates are forced on for all `OptimizedEntry` components so authors can inspect variant
changes immediately.

### Web Components

The React SDK keeps rendering React components. `OptimizedEntry` does not render through custom
elements, and this package does not import or register Web Components.

Use the optional `@contentful/optimization-web/web-components` subpath only when a non-React app or
a deliberate custom-element island needs vanilla custom elements. Framework wrappers around those
elements must assign complex DOM properties such as `baselineEntry`, `defaults`, `api`, `sdk`, and
callbacks after hydration, and listen for entry lifecycle events instead of trying to emulate React
render props. See the [Web SDK README](../../web-sdk/README.md#usage-with-web-components) for raw
custom-element and UMD usage.

## Development harness

The package-local development harness runs from `packages/web/frameworks/react-web-sdk/dev/`. Launch
it from the repo root:

```sh
pnpm --filter @contentful/optimization-react-web dev:launch
```

Use the harness for package development. Use the reference implementation for end-to-end integration
behavior.

## Related

- [Integrating the Optimization React Web SDK in a React app](https://contentful.github.io/optimization/documents/Documentation.Guides.integrating-the-react-web-sdk-in-a-react-app.html) -
  step-by-step React integration guide
- [Optimization Web SDK](../../web-sdk/README.md) - lower-level browser SDK wrapped by this package
- [Optimization Web Components](../../web-sdk/README.md#usage-with-web-components) - optional
  vanilla custom elements exposed from the Web SDK package
- [Optimization Web Preview Panel](../../preview-panel/README.md) - preview panel package for
  browser authoring workflows
- [React Web reference implementation](../../../../implementations/react-web-sdk/README.md) -
  application using providers, router tracking, optimized entries, live updates, and entry tracking
