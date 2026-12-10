# Support entry tracking through a layered set of consumer options

- Status: Accepted
- Scope: Optimization SDK Suite, Web SDK and React Web SDK (including their Next.js adapter)

## Summary

The SDK tracks how visitors interact with Contentful entries: views, clicks, and hovers. The same
tracking works with or without personalization. The SDK supports it through a set of options.
Options 1 to 4 form a ladder: the default needs almost no work from the integrator, and each step
hands the integrator more control over markup and lifecycle in exchange for more application code.
Options 5 to 7 cover composition in React and use without React. This ADR records those options, who
each one fits, and why the SDK keeps all of them.

## Context

### Terms

- **Integrator** - A customer engineer who adds personalization and analytics to an application.
- **Baseline entry** - The Contentful entry an application asks for.
- **Resolved entry** - The entry (baseline or variant) that is rendered for the visitor. An entry
  with no experience linked to it resolves to itself, so it can be tracked without being
  personalized.
- **Tracked element** - The DOM element the SDK observes for an entry.
- **Tracking attributes** - `data-ctfl-*` attributes on a tracked element. `data-ctfl-entry-id` is
  the only required one. Others identify the baseline entry, optimization, variant, and
  per-element overrides.
- **Automatic tracking** - The Web SDK finds elements that carry tracking attributes and observes
  them. Views, clicks, and hovers are on by default.
- **Manual tracking** - The application registers an element with `tracking.enableElement()` and
  `clearElement()`, or reports an interaction directly with `trackView()`, `trackClick()`, or
  `trackHover()`. Registered elements need no attributes.
- **Structure-sensitive code** - CSS or scripts that depend on the exact DOM around an entry, such
  as child selectors, `:nth-child`, `parentElement` traversal, or scripts that walk the DOM.
- **Insights events** - Events the SDK sends to the Insights API for entry interactions.
- **Baseline reveal timeout** - The time after which the SDK renders the baseline entry if
  resolution has not finished and no wrapper is hiding it.

### How integrators differ

Integrators differ in ways that are independent of each other, so no single position on a scale
fits them all. Some differences affect how much the integrator wants to own. Others are hard
constraints on what the application can accept.

The team:

- **Resources.** Engineers and time available for integration.
- **Experience.** Junior to senior, with or without prior personalization or analytics work.
- **Goals.** Personalization and analytics together, or analytics alone.

The application:

- **Framework and rendering mode.** React or another framework, and client-side, server-side, or
  hybrid rendering.
- **Existing markup.** Green-field applications, or brown-field applications with
  structure-sensitive code.
- **Code ownership.** Whether the team can change that structure-sensitive code, or it belongs to a
  third party or another team.
- **Component conventions.** Whether a design system already owns loading, error, and empty states.

A small team new to personalization wants the least work. A brown-field application with markup it
cannot change needs control over the DOM. A design system needs control over rendering states.
Serving all three with one design would either burden the first or constrain the others.

### How tracking is layered

| Layer                                | Role in entry tracking                                                                                                                  |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `@contentful/optimization-core`      | Builds events, applies consent, and delivers them.                                                                                      |
| `@contentful/optimization-web`       | Detects views, clicks, and hovers in the browser. Provides automatic and manual tracking. Framework-agnostic.                           |
| `@contentful/optimization-react-web` | Resolves entries in React and renders tracking attributes or registers elements for the integrator. It has no tracking engine of its own. |
| `@contentful/optimization-nextjs`    | Glue over the layers beneath it. Adds server-rendered markup that carries the same tracking attributes.                                 |

Detection and delivery are separate. Detection decides that an interaction happened. Delivery
builds a valid event, checks consent, and sends it. Every option below changes only how an element
becomes tracked. Delivery is identical for all of them.

### Behavior shared by every option

- **Consent and profile.** Detectors start only when consent or `allowedEventTypes` allows the
  matching event type (`component`, `component_click`, `component_hover`). Insights events need a
  profile in SDK state. Manual registration and direct `track*()` calls pass the same consent guard.
  See [Consent management][consent].
- **Precedence per element.** A manual `enableElement()` or `disableElement()` override wins, then a
  `data-ctfl-track-*` attribute, then the global automatic setting.
- **Turning tracking off.** `trackEntryInteraction` on the React root (`autoTrackEntryInteraction`
  in the Web SDK) switches automatic views, clicks, or hovers off globally. The per-entry
  `trackViews`, `trackClicks`, and `trackHovers` props override it for one entry. Manual
  registration ignores the global setting; opt out per interaction instead.
- **One carrier per element.** Track an element with `trackingRef` or with `trackingAttributes`,
  not both.
- **Empty variants.** An empty variant renders nothing and is not tracked.
- **Analytics without personalization.** An entry with no experience linked to it resolves to
  itself immediately, and `OptimizedEntry` still emits tracking attributes for it, with the baseline
  variant index and no optimization ID. Every option works for such entries, so an application that
  wants analytics only can use any of them.

The full mechanics are in [Interaction tracking in Web SDKs][concept-web].

## Decision

Support entry tracking as a set of options that share one foundation, and keep all of them.
Integrators choose among them; maintainers maintain all of them.

Every option follows these principles:

- **One foundation.** Everything builds on the framework-agnostic Web SDK, so any framework can reach
  full coverage and every option shares one delivery path.
- **Simple by default.** The default option turns on personalization and analytics together for the
  least work.
- **Control in exchange for ownership.** Each further option gives the integrator more control over
  markup and lifecycle in return for more application code, through the same configuration object,
  components, hooks, and `tracking` methods.
- **Composable at the top.** Advanced integrators can assemble the facilities the SDK uses
  internally (option 6).
- **The visitor's experience comes first.** Tracking is secondary to what the visitor sees. A
  tracking failure, missing consent or profile, or unsupported markup must not surface as an error,
  break rendering, or change the content shown. This is a goal across the SDK suite, not only for
  entry tracking.

## The options

Options 1 to 4 run from least integrator friction to most application ownership. Options 5 and 6
compose the same facilities in React components that `OptimizedEntry` cannot express. Option 7 uses
the Web SDK without React. Examples use `OptimizedEntry` from the React Web SDK unless an option says
otherwise.

Three conditions decide which option fits. Each option's lists refer back to them.

- **Code ownership.** Structure-sensitive code only justifies leaving the default wrapper when the
  integrator cannot change it, for example because it is third-party or maintained by another team.
  Code the integrator owns is better changed, which keeps option 1.
- **Parent element validity.** A `div` is invalid inside parent elements such as `ul`, `table`,
  `select`, or SVG, and inside phrasing-only parents.
- **Loading and layout.** With a wrapper, the SDK renders the baseline hidden while loading, which
  reserves its real layout. Without a wrapper, the integrator supplies a `loadingFallback` sized to
  match, or accepts a layout shift.

### 1. Default wrapper

`OptimizedEntry` renders a `div` with `display: contents`. The wrapper carries the tracking
attributes, so it adds no layout box. `wrapperProps` customizes the wrapper's attributes without
leaving the default element (see option 2).

```tsx
<OptimizedEntry baselineEntry={entry}>
  {(resolved) => <ProductCard entry={resolved} />}
</OptimizedEntry>
```

Use it when:

- The integrator wants tracking and personalization with no extra decisions. This is the common
  case.
- The code around the entry can tolerate one extra `div`. Because the wrapper is
  `display: contents`, it does not affect flex or grid layout.
- Any structure-sensitive code is the integrator's to change (see Code ownership).

Avoid it when:

- Structure-sensitive code depends on the exact structure and cannot be changed.
- The parent element rejects a `div`, such as `ul`, `table`, or `select`. Use option 2.

### 2. Configured wrapper

Keep the wrapper but choose its element and display. `as` accepts any HTML or SVG element that can
have children. `displayContents={false}` keeps the wrapper's own box and semantics. `loadingAs` picks
a valid loading element for parent elements that reject `div` and `span`, such as `ul`, `tbody`, or
`select`.
`clickable` marks a non-semantic wrapper as a click target. `wrapperProps` passes `className`, `id`,
`style`, `aria-*`, and `data-*` attributes to the wrapper in every render state.

```tsx
<ul>
  {entries.map((entry) => (
    <OptimizedEntry key={entry.sys.id} baselineEntry={entry} as="li" displayContents={false}>
      {(resolved) => <ProductCard entry={resolved} />}
    </OptimizedEntry>
  ))}
</ul>
```

Use it when:

- The parent element requires a specific child element, such as `li` in a `ul`, or `tr` in a
  `tbody`.
- Structure-sensitive code that cannot be changed keys on element type or position, and a wrapper of
  the right element type satisfies it (for example `ul > li`).
- Measuring the entry's visibility matters and its content has several root boxes or bare text.
  `displayContents={false}` gives the wrapper a real box, which the SDK measures directly. A
  `display: contents` wrapper is measured through its content.
- The integrator needs styling or accessibility hooks on the wrapper, such as `className`, `id`, or
  `aria-*`, through `wrapperProps`. A consumer `style` is merged after `display: contents`, so it can
  override `display`, but the loading `visibility: hidden` always wins. `data-ctfl-*` attributes are
  reserved for tracking, and the SDK's values override them.
- The integrator still wants the SDK to own tracking with no extra wiring.

Avoid it when:

- No extra element is acceptable, because structure-sensitive code that cannot be changed keys on
  anything the wrapper would alter. Use option 3 or 4.

### 3. No wrapper, tracking attributes on the rendered element

Pass `as={false}` and spread `trackingAttributes` onto the element the component already renders.

```tsx
<OptimizedEntry baselineEntry={entry} as={false} loadingFallback={<Skeleton />}>
  {(resolved, { trackingAttributes }) => (
    <article {...trackingAttributes}>
      <h2>{String(resolved.fields.title)}</h2>
    </article>
  )}
</OptimizedEntry>
```

Use it when:

- The DOM must not gain an element because structure-sensitive code that cannot be changed depends
  on it, or the parent element rejects any wrapper.
- The element that should be tracked is one the component already renders.
- Markup produced on the server must carry tracking attributes. Attributes survive in the HTML
  without client React, unlike a ref (see option 4).

Avoid it when:

- Code that cannot be changed enumerates or clones `dataset` or `attributes`, or rewrites an
  element's attributes after render. Other `data-*` names cannot collide with `data-ctfl-*`, but such code
  can still strip or copy the SDK's attributes.
- The element is a component that does not forward rest props, so the attributes are dropped. Use
  option 4 if it forwards a `ref`.
- The integrator changes per-element `data-ctfl-track-*` overrides after the element mounts. The Web SDK reads
  them when it adds the element, so a later change has no effect until the element is re-added.
  Option 4 re-registers on change.
- The loading area must reserve layout without a sized fallback. With no wrapper the SDK withholds
  a baseline that would be hidden, so `loadingFallback` must hold the space. The baseline renders
  after the baseline reveal timeout if resolution has not finished.

### 4. No wrapper, a ref on the rendered element

`trackingRef` registers the element through `tracking.enableElement()` for views, clicks, and
hovers. It adds no data attributes and clears the registration on unmount. `trackViews`,
`trackClicks`, and `trackHovers` set to `false` skip one interaction. `clickable` counts clicks on
a non-semantic element.

```tsx
<OptimizedEntry baselineEntry={entry} as={false} clickable>
  {(resolved, { trackingRef }) => <MyCard ref={trackingRef} entry={resolved} />}
</OptimizedEntry>
```

Use it when:

- Code that cannot be changed enumerates, clones, or strips `data-*` attributes, so the SDK's
  attributes would not survive.
- The markup must stay free of SDK attributes.
- The tracked element is a component that forwards `ref` but not rest props.
- The integrator wants per-element opt-in with the global automatic settings off, or per-element options that
  change after mount. The ref registers through `tracking.enableElement()`, which does not depend on
  the global settings and re-registers when options change.

Avoid it when:

- The markup is rendered on the server and is never hydrated by React. Refs do not run there, so
  use option 3. Tracking starts when the browser SDK runs either way.
- The component cannot forward a `ref` to a DOM element. Use option 3 if it forwards rest props.
- The integrator relies on one global switch to turn tracking off. Ref-registered elements ignore it, so opt
  out per interaction with `trackViews`, `trackClicks`, or `trackHovers`.
- The same baseline entry is nested under another tracked element. The Web SDK de-duplicates nested
  attribute-based entries with the same baseline ID, but not elements registered through a ref.

### 5. Hook in the component that owns the element

`useOptimizedEntry` resolves the entry and returns `trackingAttributes`, `trackingRef`, and
`isEmptyVariant` for a component that is not a render prop of `OptimizedEntry`.

```tsx
function Hero({ baselineEntry }: { baselineEntry: Entry }) {
  const { entry, isResolved, isEmptyVariant, trackingRef } = useOptimizedEntry({ baselineEntry })

  if (!isResolved || isEmptyVariant) return null

  return (
    <section ref={trackingRef}>
      <h1>{String(entry.fields.headline)}</h1>
    </section>
  )
}
```

The hook returns both carriers. Use `trackingRef` for a single element the component renders and
owns. Use `trackingAttributes` when the element is server-rendered or its component forwards rest
props but not a `ref`, with the same trade-offs as options 3 and 4.

Use it when:

- The tracked element is outside the render-prop child of `OptimizedEntry`, such as inside a
  design-system component or a deep child.
- The resolved entry data is needed outside JSX, for example for a prop, a hook, or an effect.

Avoid it when:

- The same baseline entry can appear nested. `OptimizedEntry` warns and skips a nested copy; the
  hook does not.
- The integrator wants the SDK to apply loading behavior. The hook reports `loadingPresentation` and
  `isResolved`, and the component renders the loading state itself.
- The same entry is also wrapped in `OptimizedEntry` and put `trackingRef` on a descendant. Track
  each entry on one element.

### 6. Your own `OptimizedEntry`-style component

For a design system with its own loading, error, and empty-variant behavior, compose the SDK's
building blocks: `useOptimizedEntry` with `loadingPresentation` and `hasCustomLoadingFallback`, plus
the exported `resolveLoadingFallback`, `resolveErrorFallback`, `resolveChildren`, and
`OPTIMIZED_ENTRY_HOST_DISPLAY`. The component can attach either carrier, as in option 5.

```tsx
function ManagedCard({ entryId, loadingFallback }: ManagedCardProps) {
  const { entry, error, isEmptyVariant, loadingPresentation, trackingRef } = useOptimizedEntry({
    entryId,
    hasCustomLoadingFallback: loadingFallback !== undefined,
  })

  if (error) return <CardError message={error.message} />
  if (!entry || loadingPresentation.showLoadingFallback) {
    return <>{resolveLoadingFallback(loadingFallback)}</>
  }

  return isEmptyVariant ? null : (
    <article ref={trackingRef}>
      <ProductCard entry={entry} />
    </article>
  )
}
```

Use it when:

- The integrator is building a shared component whose loading, error, or empty-variant states `OptimizedEntry`
  cannot express, such as a design system's own skeleton, error card, or empty-state layout.
- Neither a wrapper nor a hook inside one component fits, because the component also owns the
  element and its states.

Avoid it when:

- The integrator wants `OptimizedEntry`'s duplicate-baseline guard, hidden loading placeholder, or
  `onEntryResolved` and `onEntryError` callbacks. Each would be reimplemented.
- A configured wrapper or option 5 would do. The component then follows changes in the SDK's
  exported helpers at the integrator's cost.

### 7. Web SDK directly

Use `@contentful/optimization-web` without React, from any framework or plain JavaScript. Two
routes exist, and an application can use both.

**Attributes.** Put tracking attributes on an element; automatic tracking finds it, including
elements added or removed later. `resolveOptimizedEntryTrackingAttributes()` from
`@contentful/optimization-web/tracking-attributes` builds the attribute set for a resolved entry.

```ts
const resolvedData = optimization.resolveOptimizedEntry(baselineEntry)
const attributes = resolveOptimizedEntryTrackingAttributes(baselineEntry, resolvedData)

for (const [name, value] of Object.entries(attributes)) {
  if (value !== undefined) element.setAttribute(name, String(value))
}
```

**Manual.** Register an element, or report an interaction without any element.

```ts
// Element-based: no data attributes needed. `data` may be a function that returns current values.
optimization.tracking.enableElement('views', element, {
  data: { entryId: baselineEntry.sys.id, variantIndex: 0 },
})
optimization.tracking.clearElement('views', element)

// Element-free: the application supplies the identifiers and durations.
await optimization.trackView({ componentId: baselineEntry.sys.id, viewId: crypto.randomUUID(), viewDurationMs: 0 })
await optimization.trackClick({ componentId: baselineEntry.sys.id })
```

Use it when:

- The application is not React, or the integrator is building a framework adapter.
- No DOM element represents the interaction, such as a conversion that happens elsewhere.
- The integrator wants full control of when, and for which element, an interaction is reported.

Avoid it when:

- The integrator wants the SDK to handle loading, the baseline reveal, or live re-resolution. The
  Web SDK provides `resolveOptimizedEntry()`, but the integrator renders and updates the result.
- The integrator calls `trackView()` or `trackClick()` directly and expects the SDK to supply a
  view ID, a duration, or deduplication. The integrator supplies `viewId` and `viewDurationMs` and
  decides when to report.
- Clicks must count on a non-semantic element. Direct `trackClick()` has no click-path rules, but
  element-based click detection needs a clickable path, or `clickable: true`.
- The integrator registers elements that stay in the document after tracking should stop. Call
  `clearElement()` for those. The SDK drops overrides for elements removed from the document.

## Server-rendered markup in Next.js

Server rendering is not an additional option. It applies options 1 to 3 on the server: the server
writes the same tracking attributes, and the browser's automatic tracking observes the markup after
load.

- The server `OptimizedEntry` renders a wrapper with tracking attributes, or no wrapper with
  `as={false}` and `trackingAttributes` in the render context, as in options 1 to 3. The server
  `trackingRef` does nothing because refs do not run on the server.
- The server `OptimizedEntry` matches the client component: it defaults to `display: contents`,
  honors `displayContents`, and accepts `wrapperProps`. Direct props take precedence over
  `wrapperProps`.
- For markup the integrator renders directly, `getServerTrackingAttributes()` from
  `@contentful/optimization-nextjs/tracking-attributes` builds the attributes from a baseline entry
  and its resolved data.
- `OptimizationAnalyticsRoot` starts a browser analytics runtime for server, static, or Edge
  markup. It tracks the page and entry interactions without re-resolving content.
- Client Components import the same `OptimizedEntry`, `useOptimizedEntry`, and helpers from the
  package's `/client` entry.

See the [App Router][nextjs-app] and [Pages Router][nextjs-pages] guides.

## Why the breadth is justified

The table maps integrator situations to the options that serve them. No single option appears in
every row, which is the reason the SDK keeps more than one.

| Integrator situation                                                    | Options that fit | What decides it                                                                                                 |
| ----------------------------------------------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------- |
| Small team, little personalization experience, wants analytics quickly  | 1                | Nothing about the parent element or surrounding code needs a decision.                                          |
| Green-field app, no markup constraints                                  | 1, 2             | Whether the parent element accepts a `div`.                                                                     |
| Brown-field app with structure-sensitive code the team can change       | 1, 2             | Update the code; the wrapper is then harmless.                                                                  |
| Brown-field app with structure-sensitive code the team cannot change    | 2, 3, 4          | Whether a wrapper of the right element type is enough.                                                          |
| Lists, tables, and selects as parent elements                           | 2, 3, 4          | Whether the parent element accepts the wrapper element.                                                         |
| Code that strips, clones, or enumerates `data-*` attributes             | 4, 5, 6\*, 7     | Attributes must not be the only carrier.                                                                        |
| Design system with its own loading, error, and empty states             | 5, 6             | Whether the tracked element lives in the render-prop child.                                                     |
| Server-rendered or static markup, including Edge                        | 1, 2, 3          | Attributes survive without client React; refs need it. See [Server-rendered markup in Next.js](#server-rendered-markup-in-nextjs). |
| Analytics only, no personalization                                      | Any              | Entries without an experience resolve to themselves.                                                            |
| Non-React framework or custom adapter                                   | 7                | No React layer is available.                                                                                    |
| Interactions with no rendered entry, such as conversions                | 7                | No element exists to observe.                                                                                   |

\* Option 6 can use either `trackingRef` or `trackingAttributes`. In this row it must use the ref.

## Consequences

- Most integrators use option 1 and never meet the others. Defaults stay simple.
- Every option reaches the same delivery path, so consent, profile, and queue behavior are the same
  everywhere. A change to delivery applies to all options.
- The React layer exposes several surfaces (`OptimizedEntry` props, render context, hook results,
  exported helpers) that must stay consistent with the Web SDK's attributes and `tracking` methods.
  The Next.js adapter mirrors them.
- Keeping every option has a cost. Maintainers carry a larger test and reference-implementation
  matrix, and each public change to the Web SDK's attributes or `tracking` methods must be mirrored
  across the React, Next.js, and direct-use surfaces. Drift between them is the main risk.
- Reference implementations cover common and some uncommon cases. They cannot cover every
  combination, so the guides explain each option and its constraints.
- Integrators who choose options 3 to 7 accept ownership of markup, cleanup, and constraints
  described above in exchange for control.

## Appendix: illustrative adapters for other frameworks

No Angular, Svelte, or Vue adapter exists. These sketches show what the same options look like on
top of the Web SDK, so readers can anticipate the differences. They are illustrative only and are
not tested. The Angular
[reference implementation][angular-ref] uses the Web SDK directly with both the attribute and
manual routes.

Expected differences from React:

- Directives, actions, and template refs replace the wrapper component. They bind to the
  integrator's own element, so options 3 and 4 are the natural default and the wrapper options
  (1 and 2) are less relevant.
- Cleanup follows each framework's destroy hook. Call `clearElement()` there so elements that stay
  in the document stop tracking; the SDK drops overrides for elements removed from the document.
- Loading and empty-variant handling is the integrator's template logic, as in options 5 and 6.
- Server rendering and hydration follow each framework's own model; attributes written on the
  server work the same way as in Next.js.

### Angular

```ts
@Directive({ selector: '[ctflTrack]', standalone: true })
export class CtflTrackDirective {
  readonly ctflTrack = input.required<TrackedEntryData>()
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly tracking = inject(OptimizationService).tracking

  constructor() {
    effect((onCleanup) => {
      const data = this.ctflTrack()
      this.tracking.enableElement('views', this.element, { data })
      onCleanup(() => this.tracking.clearElement('views', this.element))
    })
  }
}
```

```html
<article [ctflTrack]="tracked()">…</article>
<!-- Attribute route: [attr.data-ctfl-entry-id]="tracked().entryId" -->
```

### Svelte

```ts
export function track(node: HTMLElement, data: TrackedEntryData) {
  optimization.tracking.enableElement('views', node, { data })
  return {
    update: (next: TrackedEntryData) => optimization.tracking.enableElement('views', node, { data: next }),
    destroy: () => optimization.tracking.clearElement('views', node),
  }
}
```

```svelte
<article use:track={tracked}>…</article>
<!-- Attribute route: <article {...trackingAttributes}> -->
```

### Vue

```ts
export const vTrack: Directive<HTMLElement, TrackedEntryData> = {
  mounted: (el, { value }) => optimization.tracking.enableElement('views', el, { data: value }),
  updated: (el, { value }) => optimization.tracking.enableElement('views', el, { data: value }),
  unmounted: (el) => optimization.tracking.clearElement('views', el),
}
```

```vue
<article v-track="tracked">…</article>
<!-- Attribute route: <article v-bind="trackingAttributes"> -->
```

[concept-web]: https://contentful.github.io/optimization/documents/Documentation.Concepts.interaction-tracking-in-web-sdks.html
[consent]: https://contentful.github.io/optimization/documents/Documentation.Concepts.Consent_management_in_the_Optimization_SDK_Suite.html
[nextjs-app]: https://contentful.github.io/optimization/documents/Documentation.Guides.integrating-the-optimization-sdk-in-a-nextjs-app-router-app.html
[nextjs-pages]: https://contentful.github.io/optimization/documents/Documentation.Guides.integrating-the-optimization-sdk-in-a-nextjs-pages-router-app.html
[angular-ref]: https://contentful.github.io/optimization/documents/implementations_web-sdk_angular_README.html
