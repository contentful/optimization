import {
  advance,
  createEntryTrackingHarness,
  deferred,
  installIOPolyfill,
} from '../../../test/helpers'
import { createEntryViewDetector, type EntryViewTrackingCore } from './createEntryViewDetector'

const rect = (left: number, top: number, width: number, height: number): DOMRect =>
  new DOMRect(left, top, width, height)

const setRect = (element: Element, value: DOMRectReadOnly): void => {
  rs.spyOn(element, 'getBoundingClientRect').mockReturnValue(value)
}

const toDomRectList = (rects: DOMRect[]): DOMRectList => {
  const list: DOMRectList = {
    [Symbol.iterator]: () => rects[Symbol.iterator](),
    item: (index: number): DOMRect | null => rects[index] ?? null,
    length: rects.length,
  }

  rects.forEach((value, index) => {
    Object.defineProperty(list, index, { value })
  })

  return list
}

const stubRangeRects = (rectsByElement: Map<Element, DOMRect[]>): void => {
  let selected: Element | undefined
  const range = document.createRange()

  rs.spyOn(range, 'detach').mockImplementation(() => undefined)
  rs.spyOn(range, 'getClientRects').mockImplementation(() =>
    toDomRectList(selected ? (rectsByElement.get(selected) ?? []) : []),
  )
  rs.spyOn(range, 'selectNodeContents').mockImplementation((node: Node) => {
    selected = node instanceof Element ? node : undefined
  })
  rs.spyOn(document, 'createRange').mockReturnValue(range)
}

function createCore(): {
  core: EntryViewTrackingCore
  trackView: ReturnType<typeof rs.fn>
} {
  const trackView = rs.fn().mockResolvedValue(undefined)

  const core: EntryViewTrackingCore = {
    trackView,
  }

  return { core, trackView }
}

describe('EntryViewTracker', () => {
  const io = installIOPolyfill()

  beforeEach(() => {
    rs.useFakeTimers()
    rs.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback): number =>
      window.setTimeout(() => {
        callback(Date.now())
      }, 0),
    )
    rs.stubGlobal('cancelAnimationFrame', (id: number): void => {
      window.clearTimeout(id)
    })
    document.body.innerHTML = ''
  })

  afterEach(() => {
    document.body.innerHTML = ''
    rs.clearAllTimers()
    rs.restoreAllMocks()
  })

  afterAll(() => {
    io.restore()
  })

  it('auto-observes discovered entry elements and tracks views', async () => {
    const entry = document.createElement('div')
    entry.dataset.ctflEntryId = 'entry-auto-view'
    document.body.append(entry)

    const { core, trackView } = createCore()
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.start()

    const instance = io.getLast()

    if (!instance) {
      throw new Error('IntersectionObserver polyfill instance not found')
    }

    instance.trigger({ target: entry, isIntersecting: true, intersectionRatio: 1 })

    await advance(1000)

    expect(trackView).toHaveBeenCalledTimes(1)
    expect(trackView).toHaveBeenCalledWith(
      expect.objectContaining({
        componentId: 'entry-auto-view',
        viewId: expect.any(String),
        viewDurationMs: 1000,
      }),
    )

    cleanup()
  })

  it('tracks a display:contents entry through its single rendered child', async () => {
    const entry = document.createElement('div')
    entry.dataset.ctflEntryId = 'entry-single-child-view'
    entry.style.display = 'contents'
    const child = document.createElement('section')
    entry.append(child)
    document.body.append(entry)

    const { core, trackView } = createCore()
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.start()

    const instance = io.getLast()

    if (!instance) {
      throw new Error('IntersectionObserver polyfill instance not found')
    }

    instance.trigger({ target: child, isIntersecting: true, intersectionRatio: 1 })

    await advance(1000)

    expect(trackView).toHaveBeenCalledTimes(1)
    expect(trackView).toHaveBeenCalledWith(
      expect.objectContaining({
        componentId: 'entry-single-child-view',
        viewId: expect.any(String),
        viewDurationMs: 1000,
      }),
    )

    cleanup()
  })

  it('tracks a multi-child display:contents entry from aggregate child visibility', async () => {
    const root = document.createElement('div')
    setRect(root, rect(0, 0, 300, 100))
    document.body.append(root)

    const entry = document.createElement('div')
    entry.dataset.ctflEntryId = 'entry-aggregate-view'
    entry.style.display = 'contents'

    const first = document.createElement('div')
    const second = document.createElement('div')
    entry.append(first, second)
    root.append(entry)

    stubRangeRects(
      new Map<Element, DOMRect[]>([[entry, [rect(0, 180, 100, 60), rect(160, 20, 100, 60)]]]),
    )

    const { core, trackView } = createCore()
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.start({ root })

    await advance(1000)

    expect(trackView).toHaveBeenCalledTimes(1)
    expect(trackView).toHaveBeenCalledWith(
      expect.objectContaining({
        componentId: 'entry-aggregate-view',
        viewId: expect.any(String),
        viewDurationMs: 1000,
      }),
    )

    cleanup()
  })

  it('uses virtual aggregate tracking for text display:contents entries', async () => {
    const root = document.createElement('div')
    setRect(root, rect(0, 0, 300, 100))
    document.body.append(root)

    const entry = document.createElement('div')
    entry.dataset.ctflEntryId = 'entry-text-view'
    entry.style.display = 'contents'
    entry.append('Plain text')
    root.append(entry)

    stubRangeRects(new Map<Element, DOMRect[]>([[entry, [rect(10, 10, 120, 20)]]]))

    const { core, trackView } = createCore()
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.start({ root })

    await advance(1000)

    expect(trackView).toHaveBeenCalledTimes(1)
    expect(trackView).toHaveBeenCalledWith(
      expect.objectContaining({
        componentId: 'entry-text-view',
        viewId: expect.any(String),
        viewDurationMs: 1000,
      }),
    )

    cleanup()
  })

  it('emits start and final updates for virtual aggregate entries', async () => {
    const root = document.createElement('div')
    setRect(root, rect(0, 0, 300, 100))
    document.body.append(root)

    const entry = document.createElement('div')
    entry.dataset.ctflEntryId = 'entry-aggregate-duration'
    entry.style.display = 'contents'
    entry.append(document.createElement('div'), document.createElement('div'))
    root.append(entry)

    const rectsByElement = new Map<Element, DOMRect[]>([[entry, [rect(10, 10, 100, 40)]]])
    stubRangeRects(rectsByElement)

    const { core, trackView } = createCore()
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.start({ root })

    await advance(1000)
    await advance(400)

    rectsByElement.set(entry, [rect(10, 140, 100, 40)])
    document.dispatchEvent(new Event('scroll'))
    await advance(0)
    await Promise.resolve()
    await Promise.resolve()

    expect(trackView).toHaveBeenCalledTimes(2)

    const firstPayload = trackView.mock.calls[0]?.[0]
    const finalPayload = trackView.mock.calls[1]?.[0]

    expect(firstPayload).toEqual(
      expect.objectContaining({
        componentId: 'entry-aggregate-duration',
        viewDurationMs: 1000,
      }),
    )
    expect(finalPayload).toEqual(
      expect.objectContaining({
        componentId: 'entry-aggregate-duration',
        viewId: firstPayload?.viewId,
        viewDurationMs: 1400,
      }),
    )

    cleanup()
  })

  it('retargets display:contents entries after child mutations without duplicate tracking', async () => {
    const root = document.createElement('div')
    setRect(root, rect(0, 0, 300, 100))
    document.body.append(root)

    const entry = document.createElement('div')
    entry.dataset.ctflEntryId = 'entry-retarget-view'
    entry.style.display = 'contents'

    const first = document.createElement('div')
    entry.append(first)
    root.append(entry)

    stubRangeRects(new Map<Element, DOMRect[]>([[entry, [rect(10, 10, 100, 40)]]]))

    const { core, trackView } = createCore()
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.start({ root })

    const instance = io.getLast()

    if (!instance) {
      throw new Error('IntersectionObserver polyfill instance not found')
    }

    const second = document.createElement('div')
    entry.append(second)
    await Promise.resolve()
    await advance(0)

    instance.trigger({ target: first, isIntersecting: true, intersectionRatio: 1 })
    await advance(1000)

    expect(trackView).toHaveBeenCalledTimes(1)
    expect(trackView).toHaveBeenCalledWith(
      expect.objectContaining({
        componentId: 'entry-retarget-view',
        viewId: expect.any(String),
        viewDurationMs: 1000,
      }),
    )

    cleanup()
  })

  it('retargets display:contents entries on resize when a stylesheet changes the rendered child', async () => {
    const stylesheet = document.createElement('style')
    stylesheet.textContent = '.second { display: none }'
    document.head.append(stylesheet)

    const root = document.createElement('div')
    setRect(root, rect(0, 0, 300, 100))
    document.body.append(root)

    const entry = document.createElement('div')
    entry.dataset.ctflEntryId = 'entry-resize-retarget-view'
    entry.style.display = 'contents'

    const first = document.createElement('div')
    first.className = 'first'
    const second = document.createElement('div')
    second.className = 'second'
    entry.append(first, second)
    root.append(entry)

    const { core, trackView } = createCore()
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.start({ root })

    const instance = io.getLast()

    if (!instance) {
      throw new Error('IntersectionObserver polyfill instance not found')
    }

    // A media query would do this: no DOM mutation inside the entry, only a resize.
    stylesheet.textContent = '.first { display: none }'
    window.dispatchEvent(new Event('resize'))

    instance.trigger({ target: second, isIntersecting: true, intersectionRatio: 1 })
    await advance(1000)

    expect(trackView).toHaveBeenCalledTimes(1)

    cleanup()
    stylesheet.remove()
  })

  it('re-measures virtual display:contents entries that move without any event', async () => {
    const root = document.createElement('div')
    setRect(root, rect(0, 0, 300, 100))
    document.body.append(root)

    const entry = document.createElement('div')
    entry.dataset.ctflEntryId = 'entry-poll-view'
    entry.style.display = 'contents'
    entry.append('Plain text')
    root.append(entry)

    const rects = new Map<Element, DOMRect[]>([[entry, [rect(10, 500, 120, 20)]]])
    stubRangeRects(rects)

    const { core, trackView } = createCore()
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.start({ root })
    await advance(1000)
    expect(trackView).not.toHaveBeenCalled()

    // No scroll, resize, transition, animation, load, or tracked mutation.
    rects.set(entry, [rect(10, 10, 120, 20)])
    await advance(2000)

    expect(trackView).toHaveBeenCalledTimes(1)

    cleanup()
  })

  it('tracks an outer entry and a nested entry that share a rendered child', async () => {
    const root = document.createElement('div')
    setRect(root, rect(0, 0, 300, 100))
    document.body.append(root)

    const outer = document.createElement('div')
    outer.dataset.ctflEntryId = 'entry-outer-view'
    outer.style.display = 'contents'
    const nested = document.createElement('div')
    nested.dataset.ctflEntryId = 'entry-nested-view'
    nested.style.display = 'contents'
    const child = document.createElement('div')
    nested.append(child)
    outer.append(nested)
    root.append(outer)

    const observed: Element[] = []
    const PolyfilledIO = globalThis.IntersectionObserver
    class RecordingIO extends PolyfilledIO {
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        super(callback, options)
        const { observe } = this
        this.observe = (target: Element): void => {
          observed.push(target)
          observe.call(this, target)
        }
      }
    }
    rs.stubGlobal('IntersectionObserver', RecordingIO)

    const { core, trackView } = createCore()
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.start({ root })
    rs.stubGlobal('IntersectionObserver', PolyfilledIO)

    const instance = io.getLast()

    if (!instance) {
      throw new Error('IntersectionObserver polyfill instance not found')
    }

    // A state joining an already-observed target must get a fresh initial notification.
    expect(observed.filter((target) => target === child).length).toBeGreaterThan(1)

    instance.trigger({ target: child, isIntersecting: true, intersectionRatio: 1 })
    await advance(1000)

    expect(trackView).toHaveBeenCalledTimes(2)
    expect(trackView).toHaveBeenCalledWith(
      expect.objectContaining({ componentId: 'entry-outer-view' }),
    )
    expect(trackView).toHaveBeenCalledWith(
      expect.objectContaining({ componentId: 'entry-nested-view' }),
    )

    cleanup()
  })

  it('measures nested entries as part of an outer display:contents entry', async () => {
    const root = document.createElement('div')
    setRect(root, rect(0, 0, 300, 100))
    document.body.append(root)

    const outer = document.createElement('div')
    outer.dataset.ctflEntryId = 'entry-outer-mixed-view'
    outer.style.display = 'contents'
    const own = document.createElement('div')
    const nested = document.createElement('div')
    nested.dataset.ctflEntryId = 'entry-nested-mixed-view'
    nested.style.display = 'contents'
    const nestedChild = document.createElement('div')
    nested.append(nestedChild)
    outer.append(own, nested)
    root.append(outer)

    stubRangeRects(new Map<Element, DOMRect[]>([[outer, [rect(10, 10, 100, 40)]]]))

    const { core, trackView } = createCore()
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.start({ root })
    await advance(1000)

    // Two rendered targets (own child and the nested child) means aggregate measurement.
    expect(trackView).toHaveBeenCalledWith(
      expect.objectContaining({ componentId: 'entry-outer-mixed-view' }),
    )

    cleanup()
  })

  it('prefers manual data when manually observing an element', async () => {
    const element = document.createElement('section')
    document.body.append(element)

    const { core, trackView } = createCore()
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.start()
    tracker.enableElement(element, { data: { entryId: 'manual-view-entry' } })

    const instance = io.getLast()

    if (!instance) {
      throw new Error('IntersectionObserver polyfill instance not found')
    }

    instance.trigger({ target: element, isIntersecting: true, intersectionRatio: 1 })

    await advance(1000)

    expect(trackView).toHaveBeenCalledTimes(1)
    expect(trackView).toHaveBeenCalledWith(
      expect.objectContaining({
        componentId: 'manual-view-entry',
        viewId: expect.any(String),
        viewDurationMs: 1000,
      }),
    )

    cleanup()
  })

  it('stops tracking after clearing a manual element override', async () => {
    const element = document.createElement('article')
    document.body.append(element)

    const { core, trackView } = createCore()
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.start()
    tracker.enableElement(element, { data: { entryId: 'manual-view-entry' } })
    tracker.clearElement(element)

    const instance = io.getLast()

    if (!instance) {
      throw new Error('IntersectionObserver polyfill instance not found')
    }

    instance.trigger({ target: element, isIntersecting: true, intersectionRatio: 1 })

    await advance(0)

    expect(trackView).not.toHaveBeenCalled()

    cleanup()
  })

  it('stops tracking an auto-observed entry after explicit disable override', async () => {
    const entry = document.createElement('div')
    entry.dataset.ctflEntryId = 'entry-auto-view-disabled'
    document.body.append(entry)

    const { core, trackView } = createCore()
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.start()
    tracker.disableElement(entry)

    const instance = io.getLast()

    if (!instance) {
      throw new Error('IntersectionObserver polyfill instance not found')
    }

    instance.trigger({ target: entry, isIntersecting: true, intersectionRatio: 1 })

    await advance(0)

    expect(trackView).not.toHaveBeenCalled()

    cleanup()
  })

  it('disables view tracking for auto-tracked entries via data-ctfl-track-views=false', async () => {
    const entry = document.createElement('div')
    entry.dataset.ctflEntryId = 'entry-auto-view-disabled-by-data'
    entry.dataset.ctflTrackViews = 'false'
    document.body.append(entry)

    const { core, trackView } = createCore()
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.start()

    const instance = io.getLast()

    if (!instance) {
      throw new Error('IntersectionObserver polyfill instance not found')
    }

    instance.trigger({ target: entry, isIntersecting: true, intersectionRatio: 1 })

    await advance(0)

    expect(trackView).not.toHaveBeenCalled()

    cleanup()
  })

  it('force-enables view tracking via data-ctfl-track-views=true when auto-tracking is disabled', async () => {
    const entry = document.createElement('div')
    entry.dataset.ctflEntryId = 'entry-auto-view-enabled-by-data'
    entry.dataset.ctflTrackViews = 'true'
    document.body.append(entry)

    const { core, trackView } = createCore()
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.setAuto(false)
    tracker.start()

    const instance = io.getLast()

    if (!instance) {
      throw new Error('IntersectionObserver polyfill instance not found')
    }

    instance.trigger({ target: entry, isIntersecting: true, intersectionRatio: 1 })

    await advance(1000)

    expect(trackView).toHaveBeenCalledTimes(1)
    expect(trackView).toHaveBeenCalledWith(
      expect.objectContaining({
        componentId: 'entry-auto-view-enabled-by-data',
        viewId: expect.any(String),
        viewDurationMs: 1000,
      }),
    )

    cleanup()
  })

  it('emits sticky only once per element across visibility cycles after success', async () => {
    const entry = document.createElement('div')
    entry.dataset.ctflEntryId = 'entry-sticky-once'
    entry.dataset.ctflSticky = 'true'
    document.body.append(entry)

    const stickySuccess = {}
    const trackView = rs.fn().mockResolvedValue({ accepted: true, data: stickySuccess })
    const core: EntryViewTrackingCore = { trackView }
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.start()

    const instance = io.getLast()

    if (!instance) {
      throw new Error('IntersectionObserver polyfill instance not found')
    }

    instance.trigger({ target: entry, isIntersecting: true, intersectionRatio: 1 })
    await advance(1000)
    instance.trigger({ target: entry, isIntersecting: false, intersectionRatio: 0 })
    await tracker.endActive()
    instance.trigger({ target: entry, isIntersecting: true, intersectionRatio: 1 })
    await advance(1000)

    expect(trackView).toHaveBeenCalledTimes(3)
    expect(trackView.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        componentId: 'entry-sticky-once',
        sticky: true,
      }),
    )
    expect(trackView.mock.calls[1]?.[0]).toEqual(
      expect.objectContaining({
        componentId: 'entry-sticky-once',
        sticky: undefined,
      }),
    )
    expect(trackView.mock.calls[2]?.[0]).toEqual(
      expect.objectContaining({
        componentId: 'entry-sticky-once',
        sticky: undefined,
      }),
    )

    cleanup()
  })

  it('remembers an accepted sticky result across an observer restart in the same runtime', async () => {
    const entry = document.createElement('div')
    entry.dataset.ctflEntryId = 'entry-sticky-restart'
    entry.dataset.ctflSticky = 'true'
    document.body.append(entry)
    const trackView = rs.fn().mockResolvedValue({ accepted: true })
    const token = {}
    const { cleanup, tracker } = createEntryTrackingHarness(
      createEntryViewDetector({ trackView }, () => token),
    )

    tracker.start()
    io.getLast()?.trigger({ target: entry, isIntersecting: true, intersectionRatio: 1 })
    await advance(1000)
    await tracker.endActive()
    expect(trackView).toHaveBeenCalledWith(expect.objectContaining({ sticky: true }))

    tracker.stop()
    tracker.start()
    io.getLast()?.trigger({ target: entry, isIntersecting: true, intersectionRatio: 1 })
    await advance(1000)

    expect(trackView).toHaveBeenLastCalledWith(expect.objectContaining({ sticky: undefined }))
    cleanup()
  })

  it('does not remember a sticky result that settles after its observer is replaced', async () => {
    const entry = document.createElement('div')
    entry.dataset.ctflEntryId = 'entry-sticky-stale'
    entry.dataset.ctflSticky = 'true'
    document.body.append(entry)
    const pending = deferred<{ accepted: boolean }>()
    const trackView = rs
      .fn()
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValue({ accepted: true })
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector({ trackView }))

    tracker.start()
    io.getLast()?.trigger({ target: entry, isIntersecting: true, intersectionRatio: 1 })
    await advance(1000)
    expect(trackView).toHaveBeenCalledTimes(1)

    tracker.stop()
    tracker.start()
    pending.resolve({ accepted: true })
    await Promise.resolve()
    io.getLast()?.trigger({ target: entry, isIntersecting: true, intersectionRatio: 1 })
    await advance(1000)

    expect(trackView).toHaveBeenCalledTimes(2)
    expect(trackView).toHaveBeenLastCalledWith(expect.objectContaining({ sticky: true }))
    cleanup()
  })

  it('retries sticky for the same element until a successful optimization response', async () => {
    const entry = document.createElement('div')
    entry.dataset.ctflEntryId = 'entry-sticky-retry'
    entry.dataset.ctflSticky = 'true'
    document.body.append(entry)

    const stickySuccess = {}
    const trackView = rs
      .fn()
      .mockResolvedValueOnce({ accepted: false })
      .mockResolvedValueOnce({ accepted: true, data: stickySuccess })
      .mockResolvedValue({ accepted: true, data: stickySuccess })
    const core: EntryViewTrackingCore = { trackView }
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.start()

    const instance = io.getLast()

    if (!instance) {
      throw new Error('IntersectionObserver polyfill instance not found')
    }

    instance.trigger({ target: entry, isIntersecting: true, intersectionRatio: 1 })
    await advance(1000)
    instance.trigger({ target: entry, isIntersecting: false, intersectionRatio: 0 })
    await tracker.endActive()
    instance.trigger({ target: entry, isIntersecting: true, intersectionRatio: 1 })
    await advance(1000)

    expect(trackView).toHaveBeenCalledTimes(3)
    expect(trackView.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        componentId: 'entry-sticky-retry',
        sticky: true,
      }),
    )
    expect(trackView.mock.calls[1]?.[0]).toEqual(
      expect.objectContaining({
        componentId: 'entry-sticky-retry',
        sticky: true,
      }),
    )
    expect(trackView.mock.calls[2]?.[0]).toEqual(
      expect.objectContaining({
        componentId: 'entry-sticky-retry',
        sticky: undefined,
      }),
    )

    cleanup()
  })

  it('treats separately rendered elements as distinct sticky dedupe targets', async () => {
    const first = document.createElement('div')
    first.dataset.ctflEntryId = 'entry-shared-component-id'
    first.dataset.ctflSticky = 'true'
    document.body.append(first)

    const second = document.createElement('div')
    second.dataset.ctflEntryId = 'entry-shared-component-id'
    second.dataset.ctflSticky = 'true'
    document.body.append(second)

    const stickySuccess = {}
    const trackView = rs.fn().mockResolvedValue(stickySuccess)
    const core: EntryViewTrackingCore = { trackView }
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.start()

    const instance = io.getLast()

    if (!instance) {
      throw new Error('IntersectionObserver polyfill instance not found')
    }

    instance.trigger({ target: first, isIntersecting: true, intersectionRatio: 1 })
    await advance(1000)
    instance.trigger({ target: second, isIntersecting: true, intersectionRatio: 1 })
    await advance(1000)

    expect(trackView).toHaveBeenCalledTimes(2)
    expect(trackView.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        componentId: 'entry-shared-component-id',
        sticky: true,
      }),
    )
    expect(trackView.mock.calls[1]?.[0]).toEqual(
      expect.objectContaining({
        componentId: 'entry-shared-component-id',
        sticky: true,
      }),
    )

    cleanup()
  })

  it('emits a final duration update when an observed entry leaves view', async () => {
    const entry = document.createElement('div')
    entry.dataset.ctflEntryId = 'entry-view-final'
    document.body.append(entry)

    const { core, trackView } = createCore()
    const { cleanup, tracker } = createEntryTrackingHarness(createEntryViewDetector(core))

    tracker.start()

    const instance = io.getLast()

    if (!instance) {
      throw new Error('IntersectionObserver polyfill instance not found')
    }

    instance.trigger({ target: entry, isIntersecting: true, intersectionRatio: 1 })
    await advance(1000)
    await advance(500)
    instance.trigger({ target: entry, isIntersecting: false, intersectionRatio: 0 })
    await Promise.resolve()

    expect(trackView).toHaveBeenCalledTimes(2)

    const firstPayload = trackView.mock.calls[0]?.[0]
    const secondPayload = trackView.mock.calls[1]?.[0]

    expect(secondPayload).toEqual(
      expect.objectContaining({
        componentId: 'entry-view-final',
        viewId: firstPayload?.viewId,
        viewDurationMs: 1500,
      }),
    )

    cleanup()
  })
})
