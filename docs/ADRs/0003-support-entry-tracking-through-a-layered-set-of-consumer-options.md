# Support entry tracking through a layered set of consumer options

- Status: Accepted
- Scope: Optimization SDK Suite, Web SDK and React Web SDK (including their Next.js adapter)

## Summary

The SDK tracks how visitors interact with Contentful entries: views, clicks, and hovers. The same
tracking works with or without personalization. The SDK supports it through a ladder of options.
The default needs almost no work from the integrator. Each step down the ladder hands the integrator
more control over markup and lifecycle in exchange for more application code. This ADR records those
options, who each one fits, and why the SDK keeps all of them.

## Context

### Terms

- **Integrator** - A customer engineer who adds personalization and analytics to an application.
- **Baseline entry** - The Contentful entry an application asks for. **Resolved entry** - The
  entry (baseline or variant) that is rendered for the visitor. An entry with no experience linked
  to it resolves to itself, so it can be tracked without being personalized.
- **Tracked element** - The DOM element the SDK observes for an entry.
- **Tracking attributes** - `data-ctfl-*` attributes on a tracked element. `data-ctfl-entry-id` is
  the only required one. Others identify the baseline entry, optimization, variant, and
  per-element overrides.
- **Automatic tracking** - The Web SDK finds elements that carry tracking attributes and observes
  them. Views, clicks, and hovers are on by default.
- **Manual tracking** - The application registers an element with `tracking.enableElement()` and
  `clearElement()`, or reports an interaction directly with `trackView()`, `trackClick()`, or
  `trackHover()`. Registered elements need no attributes.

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

The full mechanics are in [Interaction tracking in Web SDKs][concept-web].

### Integrators differ

One design cannot serve every integrator. They differ in:

- Resources: engineers and time available for integration.
- Experience: junior to senior, with or without prior personalization or analytics work.
- Rendering mode: client-side, server-side, or hybrid.
- Client-side complexity and maturity: green-field applications and brown-field applications with
  legacy markup, CSS selectors, and DOM-crawling scripts.
- Goals: personalization and analytics together, or analytics alone.

## Decision

Offer entry tracking as layered options that share one foundation and one set of facilities.

- Build everything on the framework-agnostic Web SDK so any framework can reach full coverage.
- Make the common case the default: personalization and analytics are on, and the least work gets
  a tracked entry.
- Add options in increasing order of application ownership, each reached through the same
  configuration object, components, hooks, and `tracking` methods.
- Let the most advanced integrators compose the same facilities the SDK uses internally.
- Fail gracefully: tracking problems are not surfaced to the visitor as errors.

All options below are supported. Integrators choose among them; maintainers maintain all of them.

## The options

Options run from least integrator friction to most application ownership. Examples use
`OptimizedEntry` from the React Web SDK unless an option says otherwise.

Three conditions decide which option fits. Each option's lists refer back to them.

- **Code ownership.** Markup-sensitive code, such as CSS child selectors or scripts that walk the
  DOM, only justifies leaving the default wrapper when the integrator cannot change it, for example
  because it is third-party or maintained by another team. Code the integrator owns is better
  changed, which keeps option 1.
- **Host validity.** A `div` is invalid inside hosts such as `ul`, `table`, `select`, SVG, or
  phrasing-only parents.
- **Loading and layout.** With a wrapper, the SDK renders the baseline hidden while loading, which
  reserves its real layout. Without a wrapper, the integrator supplies a `loadingFallback` sized to
  match, or accepts a layout shift.

### 1. Default wrapper

`OptimizedEntry` renders a `div` with `display: contents`. The wrapper carries the tracking
attributes, so it adds no layout box.

```tsx
<OptimizedEntry baselineEntry={entry}>
  {(resolved) => <ProductCard entry={resolved} />}
</OptimizedEntry>
```

Use it when:

- You want tracking and personalization with no extra decisions. This is the common case.
- The code around the entry can tolerate one extra `div`. Because the wrapper is
  `display: contents`, it does not affect flex or grid layout.
- Any CSS or script that is sensitive to structure is yours to change.

Avoid it when:

- CSS child selectors, `:nth-child`, `parentElement` traversal, or DOM-crawling scripts depend on
  the exact structure and cannot be changed, for example because they come from a third party or
  another team's package. If you own that code, update it instead.
- The host rejects a `div`, such as `ul`, `table`, or `select`. Use option 2.

### 2. Configured wrapper

Keep the wrapper but choose its element and display. `as` accepts any HTML or SVG element that can
have children. `displayContents={false}` keeps the wrapper's own box and semantics. `loadingAs` picks
a valid loading element for hosts that reject `div` and `span`, such as `ul`, `tbody`, or `select`.
`clickable` marks a non-semantic wrapper as a click target.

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

- The host requires a specific child element, such as `li` in a `ul`, or `tr` in a `tbody`.
- Structure-sensitive code you cannot change keys on element type or position, and a wrapper of
  the right element type satisfies it (for example `ul > li`).
- Measuring the entry's visibility matters and its content has several root boxes or bare text.
  `displayContents={false}` gives the wrapper a real box, which the SDK measures directly. A
  `display: contents` wrapper is measured through its content.
- You still want the SDK to own tracking with no extra wiring.

Avoid it when:

- No extra element is acceptable, because the structure-sensitive code cannot change and keys on
  anything the wrapper would alter. Use option 3 or 4.

### 3. No wrapper, tracking attributes on your element

Pass `as={false}` and spread `trackingAttributes` onto the element you already render.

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

- The DOM must not gain an element because structure-sensitive code you cannot change depends on
  it, or the host rejects any wrapper.
- The element that should be tracked is one your component already renders.
- Markup produced on the server must carry tracking attributes. Attributes survive in the HTML
  without client React, unlike a ref (see option 4).

Avoid it when:

- Code you cannot change enumerates or clones `dataset` or `attributes`, or rewrites an element's
  attributes after render. Other `data-*` names cannot collide with `data-ctfl-*`, but such code
  can still strip or copy the SDK's attributes.
- The element is a component that does not forward rest props, so the attributes are dropped. Use
  option 4 if it forwards a `ref`.
- You change per-element `data-ctfl-track-*` overrides after the element mounts. The Web SDK reads
  them when it adds the element, so a later change has no effect until the element is re-added.
  Option 4 re-registers on change.
- You need the loading area to reserve layout without sizing a fallback yourself. With no wrapper
  the SDK withholds a baseline that would be hidden, so `loadingFallback` must hold the space. The
  baseline renders after the baseline reveal timeout if resolution has not finished.

An empty variant renders nothing and is not tracked.

### 4. No wrapper, a ref on your element

`trackingRef` registers your element through `tracking.enableElement()` for views, clicks, and
hovers. It adds no data attributes and clears the registration on unmount. `trackViews`,
`trackClicks`, and `trackHovers` set to `false` skip one interaction. `clickable` counts clicks on
a non-semantic element.

```tsx
<OptimizedEntry baselineEntry={entry} as={false} clickable>
  {(resolved, { trackingRef }) => <MyCard ref={trackingRef} entry={resolved} />}
</OptimizedEntry>
```

Use it when:

- Code you cannot change enumerates, clones, or strips `data-*` attributes, so the SDK's
  attributes would not survive.
- The markup must stay free of SDK attributes.
- The tracked element is a component that forwards `ref` but not rest props.
- You want per-element opt-in with the global automatic settings off, or per-element options that
  change after mount. The ref registers through `tracking.enableElement()`, which does not depend on
  the global settings and re-registers when options change.

Avoid it when:

- The markup is rendered on the server and is never hydrated by React. Refs do not run there, so
  use option 3. Tracking starts when the browser SDK runs either way.
- The component cannot forward a `ref` to a DOM element. Use option 3 if it forwards rest props.
- You rely on one global switch to turn tracking off. Ref-registered elements ignore it, so opt
  out per interaction with `trackViews`, `trackClicks`, or `trackHovers`.
- You nest the same baseline entry under another tracked element. The Web SDK de-duplicates nested
  attribute-based entries with the same baseline ID, but not elements registered through a ref.

For one element, use `trackingRef` or `trackingAttributes`, not both.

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

Use it when:

- The tracked element is outside the render-prop child of `OptimizedEntry`, such as inside a
  design-system component or a deep child.
- You need the resolved entry data outside JSX, for example for a prop, a hook, or an effect.

Avoid it when:

- The same baseline entry can appear nested. `OptimizedEntry` warns and skips a nested copy; the
  hook does not.
- You want the SDK to apply loading behavior. The hook reports `loadingPresentation` and
  `isResolved`, and you render the loading state yourself.
- You also wrap the same entry in `OptimizedEntry` and put `trackingRef` on a descendant. Track
  each entry on one element.

### 6. Your own `OptimizedEntry`-style component

For a design system with its own loading, error, and empty-variant behavior, compose the SDK's
building blocks: `useOptimizedEntry` with `loadingPresentation` and `hasCustomLoadingFallback`, plus
the exported `resolveLoadingFallback`, `resolveErrorFallback`, `resolveChildren`, and
`OPTIMIZED_ENTRY_HOST_DISPLAY`.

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

- You are building a shared component whose loading, error, or empty-variant states `OptimizedEntry`
  cannot express, such as a design system's own skeleton, error card, or empty-state layout.
- Neither a wrapper nor a hook inside one component fits, because the component also owns the
  element and its states.

Avoid it when:

- You want `OptimizedEntry`'s duplicate-baseline guard, hidden loading placeholder, or
  `onEntryResolved` and `onEntryError` callbacks. You would reimplement each.
- A configured wrapper or option 5 would do. The component then follows changes in the SDK's
  exported helpers at your cost.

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

// Element-free: you supply the identifiers and durations.
await optimization.trackView({ componentId: baselineEntry.sys.id, viewId: crypto.randomUUID(), viewDurationMs: 0 })
await optimization.trackClick({ componentId: baselineEntry.sys.id })
```

Use it when:

- The application is not React, or you are building a framework adapter.
- No DOM element represents the interaction, such as a conversion that happens elsewhere.
- You want full control of when, and for which element, an interaction is reported.

Avoid it when:

- You want the SDK to handle loading, the baseline reveal, or live re-resolution. The Web SDK
  provides `resolveOptimizedEntry()`, but you render and update the result.
- You call `trackView()` or `trackClick()` directly and expect the SDK to supply a view ID, a
  duration, or deduplication. You supply `viewId` and `viewDurationMs`, and you decide when to
  report.
- Clicks must count on a non-semantic element. Direct `trackClick()` has no click-path rules, but
  element-based click detection needs a clickable path, or `clickable: true`.
- You register elements that stay in the document after tracking should stop. Call
  `clearElement()` for those. The SDK drops overrides for elements removed from the document.

### Server-rendered markup in Next.js

Server rendering adds no separate tracking concept. The server writes the same tracking attributes, and
the browser's automatic tracking observes the markup after load.

- The server `OptimizedEntry` renders a wrapper with tracking attributes, or no wrapper with
  `as={false}` and `trackingAttributes` in the render context, as in options 1 to 3. The server
  `trackingRef` does nothing because refs do not run on the server.
- For markup you render yourself, `getServerTrackingAttributes()` from
  `@contentful/optimization-nextjs/tracking-attributes` builds the attributes from a baseline entry
  and its resolved data.
- `OptimizationAnalyticsRoot` starts a browser analytics runtime for server, static, or Edge
  markup. It tracks the page and entry interactions without re-resolving content.
- Client Components import the same `OptimizedEntry`, `useOptimizedEntry`, and helpers from the
  package's `/client` entry.

See the [App Router][nextjs-app] and [Pages Router][nextjs-pages] guides.

### Analytics without personalization

Personalization is not a prerequisite for tracking. An entry with no experience linked to it
resolves to itself immediately, and `OptimizedEntry` still emits tracking attributes for it, with
the baseline variant index and no optimization ID. Every option above works for such entries.
Applications that want analytics only can use `OptimizedEntry` on plain entries, use
`OptimizationAnalyticsRoot` for server-rendered markup, or use the Web SDK directly (option 7).

## Why the breadth is justified

The table maps integrator situations to the options that serve them. No single option appears in
every row, which is the reason the SDK keeps more than one.

| Integrator situation                                                    | Options that fit | What decides it                                                     |
| ----------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------- |
| Small team, little personalization experience, wants analytics quickly  | 1                | Nothing about the host needs a decision.                            |
| Green-field app, no markup constraints                                  | 1, 2             | Whether the host accepts a `div`.                                   |
| Brown-field app with structure-sensitive code the team can change       | 1, 2             | Update the code; the wrapper is then harmless.                      |
| Brown-field app with structure-sensitive code the team cannot change    | 2, 3, 4          | Whether a wrapper of the right element type is enough.              |
| Structural hosts such as lists, tables, and selects                     | 2, 3, 4          | Whether the host accepts the wrapper element.                       |
| Code that strips, clones, or enumerates `data-*` attributes             | 4, 5, 7          | Attributes must not be the only carrier.                            |
| Design system with its own loading, error, and empty states             | 5, 6             | Whether the tracked element lives in the render-prop child.         |
| Server-rendered or static markup, including Edge                        | 1, 2, 3, Next.js | Attributes survive without client React; refs need it.              |
| Analytics only, no personalization                                      | Any              | Entries without an experience resolve to themselves.                |
| Non-React framework or custom adapter                                   | 7                | No React layer is available.                                        |
| Interactions with no rendered entry, such as conversions                | 7                | No element exists to observe.                                       |

## Consequences

- Most integrators use option 1 and never meet the others. Defaults stay simple.
- Every option reaches the same delivery path, so consent, profile, and queue behavior are the same
  everywhere. A change to delivery applies to all options.
- The React layer exposes several surfaces (`OptimizedEntry` props, render context, hook results,
  exported helpers) that must stay consistent with the Web SDK's attributes and `tracking` methods.
  The Next.js adapter mirrors them.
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
  mounted: (el, { value }) => optimization.tracking.enableElement('views', el, { data: () => value }),
  updated: (el, { value }) => optimization.tracking.enableElement('views', el, { data: () => value }),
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
