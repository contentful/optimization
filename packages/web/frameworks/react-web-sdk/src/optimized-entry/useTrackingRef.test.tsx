import { act, useState, type JSX } from 'react'
import { OptimizedEntry } from './OptimizedEntry'
import { createRuntime, makeEntry, renderComponent } from './OptimizedEntry.testUtils'
import { useOptimizedEntry } from './useOptimizedEntry'

const baseline = makeEntry('baseline-entry')

function setup(): {
  clearElement: ReturnType<typeof rs.spyOn>
  enableElement: ReturnType<typeof rs.spyOn>
  optimization: ReturnType<typeof createRuntime>['optimization']
} {
  const { optimization } = createRuntime((entry) => ({ entry }))
  const enableElement = rs.spyOn(optimization.tracking, 'enableElement')
  const clearElement = rs.spyOn(optimization.tracking, 'clearElement')

  return { clearElement, enableElement, optimization }
}

describe('trackingRef', () => {
  afterEach(() => {
    rs.restoreAllMocks()
  })

  it('registers the attached element for every interaction without data attributes', async () => {
    const { enableElement, optimization } = setup()

    const view = await renderComponent(
      <OptimizedEntry baselineEntry={baseline} as={false} clickable>
        {(_resolved, { trackingRef }) => <article ref={trackingRef}>content</article>}
      </OptimizedEntry>,
      optimization,
    )
    const article = view.container.querySelector('article')
    const data = expect.objectContaining({ entryId: 'baseline-entry' })

    expect(article?.hasAttribute('data-ctfl-entry-id')).toBe(false)
    expect(enableElement).toHaveBeenCalledWith('views', article, { data })
    expect(enableElement).toHaveBeenCalledWith('hovers', article, { data })
    expect(enableElement).toHaveBeenCalledWith('clicks', article, { data, clickable: true })

    await view.unmount()
  })

  it('skips only the interactions explicitly set to false', async () => {
    const { enableElement, optimization } = setup()

    const view = await renderComponent(
      <OptimizedEntry baselineEntry={baseline} as={false} trackHovers={false} trackViews={false}>
        {(_resolved, { trackingRef }) => <article ref={trackingRef}>content</article>}
      </OptimizedEntry>,
      optimization,
    )

    expect(enableElement.mock.calls.map(([interaction]) => interaction)).toEqual(['clicks'])

    await view.unmount()
  })

  it('clears the registration when the element unmounts', async () => {
    const { clearElement, optimization } = setup()

    const view = await renderComponent(
      <OptimizedEntry baselineEntry={baseline} as={false}>
        {(_resolved, { trackingRef }) => <article ref={trackingRef}>content</article>}
      </OptimizedEntry>,
      optimization,
    )
    const article = view.container.querySelector('article')

    await view.unmount()

    expect(clearElement).toHaveBeenCalledWith('views', article)
    expect(clearElement).toHaveBeenCalledWith('clicks', article)
    expect(clearElement).toHaveBeenCalledWith('hovers', article)
  })

  it('re-registers the element when the tracking options change', async () => {
    const { clearElement, enableElement, optimization } = setup()
    let setTrackViews: (value: boolean) => void = () => undefined

    function Host(): JSX.Element {
      const [trackViews, update] = useState(true)
      setTrackViews = update

      return (
        <OptimizedEntry baselineEntry={baseline} as={false} trackViews={trackViews}>
          {(_resolved, { trackingRef }) => <article ref={trackingRef}>content</article>}
        </OptimizedEntry>
      )
    }

    const view = await renderComponent(<Host />, optimization)
    const article = view.container.querySelector('article')

    enableElement.mockClear()
    clearElement.mockClear()
    await act(async () => {
      setTrackViews(false)
      await Promise.resolve()
    })

    expect(clearElement).toHaveBeenCalledWith('views', article)
    expect(enableElement.mock.calls.map(([interaction]) => interaction)).toEqual([
      'clicks',
      'hovers',
    ])

    await view.unmount()
  })

  it('does nothing when a wrapper carries the tracking attributes', async () => {
    const { enableElement, optimization } = setup()

    const view = await renderComponent(
      <OptimizedEntry baselineEntry={baseline}>
        {(_resolved, { trackingRef }) => <article ref={trackingRef}>content</article>}
      </OptimizedEntry>,
      optimization,
    )

    expect(enableElement).not.toHaveBeenCalled()

    await view.unmount()
  })

  it('is returned by useOptimizedEntry for consumer-owned elements', async () => {
    const { enableElement, optimization } = setup()

    function Probe(): JSX.Element {
      const { trackingRef } = useOptimizedEntry({ baselineEntry: baseline, trackClicks: false })

      return <section ref={trackingRef}>content</section>
    }

    const view = await renderComponent(<Probe />, optimization)
    const section = view.container.querySelector('section')
    const data = expect.objectContaining({ entryId: 'baseline-entry' })

    expect(enableElement.mock.calls.map(([interaction]) => interaction)).toEqual([
      'views',
      'hovers',
    ])
    expect(enableElement).toHaveBeenCalledWith('views', section, { data })

    await view.unmount()
  })
})
