import { isEntryData, isEntryElement, resolveTrackingPayload } from './resolveTrackingPayload'

describe('resolveTrackingPayload', () => {
  it('resolves tracking payload from element dataset', () => {
    const element = document.createElement('div')
    element.dataset.ctflEntryId = 'entry-1'
    element.dataset.ctflOptimizationContextId = 'ctx-1'
    element.dataset.ctflOptimizationId = 'exp-1'
    element.dataset.ctflSticky = 'TrUe'
    element.dataset.ctflVariantIndex = '7'

    expect(resolveTrackingPayload(undefined, element)).toEqual({
      componentId: 'entry-1',
      experienceId: 'exp-1',
      optimizationContextId: 'ctx-1',
      sticky: true,
      variantIndex: 7,
    })
  })

  it('prefers explicit entry data over dataset values', () => {
    const element = document.createElement('div')
    element.dataset.ctflEntryId = 'dataset-id'
    element.dataset.ctflOptimizationContextId = 'dataset-context'
    element.dataset.ctflOptimizationId = 'dataset-exp'
    element.dataset.ctflSticky = 'true'
    element.dataset.ctflVariantIndex = '4'

    const explicit = {
      entryId: 'manual-id',
      optimizationContextId: 'manual-context',
      optimizationId: 'manual-exp',
      sticky: false,
      variantIndex: 2,
    }

    expect(resolveTrackingPayload(explicit, element)).toEqual({
      componentId: 'manual-id',
      experienceId: 'manual-exp',
      optimizationContextId: 'manual-context',
      sticky: false,
      variantIndex: 2,
    })
  })

  it('calls function data each time a payload is resolved', () => {
    const element = document.createElement('div')
    let entryId = 'first'
    const data = rs.fn(() => ({ entryId }))

    expect(resolveTrackingPayload(data, element)?.componentId).toBe('first')

    entryId = 'second'

    expect(resolveTrackingPayload(data, element)?.componentId).toBe('second')
    expect(data).toHaveBeenCalledTimes(2)
  })

  it('falls back to dataset when explicit data is invalid', () => {
    const element = document.createElement('div')
    element.dataset.ctflEntryId = 'entry-from-dataset'

    expect(resolveTrackingPayload({ entryId: '  ' }, element)).toEqual({
      componentId: 'entry-from-dataset',
      experienceId: undefined,
      sticky: false,
      variantIndex: undefined,
    })
  })

  it('treats non-true sticky values as false and non-digit variant values as undefined', () => {
    const element = document.createElement('div')
    element.dataset.ctflEntryId = 'entry-2'
    element.dataset.ctflSticky = 'yes'
    element.dataset.ctflVariantIndex = '7x'

    expect(resolveTrackingPayload(undefined, element)).toEqual({
      componentId: 'entry-2',
      experienceId: undefined,
      sticky: false,
      variantIndex: undefined,
    })
  })

  it('ignores variant indexes larger than Number.MAX_SAFE_INTEGER', () => {
    const element = document.createElement('div')
    element.dataset.ctflEntryId = 'entry-3'
    element.dataset.ctflVariantIndex = '9007199254740992'

    const payload = resolveTrackingPayload(undefined, element)

    expect(payload).toEqual({
      componentId: 'entry-3',
      experienceId: undefined,
      sticky: false,
      variantIndex: undefined,
    })
  })

  it('returns undefined when no valid entry data source is available', () => {
    const element = document.createElement('div')

    expect(resolveTrackingPayload(undefined, element)).toBeUndefined()
  })
})

describe('isEntryElement', () => {
  it('returns true for elements with non-empty ctflEntryId', () => {
    const element = document.createElement('div')
    element.dataset.ctflEntryId = 'entry-ok'

    expect(isEntryElement(element)).toBe(true)
  })

  it('returns false for missing or empty ctflEntryId', () => {
    const missing = document.createElement('div')
    const empty = document.createElement('div')
    empty.dataset.ctflEntryId = '   '

    expect(isEntryElement(missing)).toBe(false)
    expect(isEntryElement(empty)).toBe(false)
  })

  it('returns false for non-element inputs', () => {
    expect(isEntryElement()).toBe(false)
  })
})

describe('isEntryData', () => {
  it('returns true for valid entry data objects', () => {
    expect(isEntryData({ entryId: 'entry-valid' })).toBe(true)
  })

  it('returns false for invalid objects and non-objects', () => {
    expect(isEntryData({ entryId: '' })).toBe(false)
    expect(isEntryData({ entryId: '   ' })).toBe(false)
    expect(isEntryData({ nope: true })).toBe(false)
    expect(isEntryData('entry')).toBe(false)
    expect(isEntryData(undefined)).toBe(false)
  })
})
