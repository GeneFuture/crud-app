import { describe, expect, it } from 'vitest'
import { generateId } from '../../../src/lib/id.js'

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

describe('generateId', () => {
  it('generates an RFC 4122 version-4 UUID', () => {
    expect(generateId()).toMatch(UUID_V4_PATTERN)
  })

  it('generates unique ids across many calls', () => {
    const ids = new Set(Array.from({ length: 200 }, () => generateId()))
    expect(ids.size).toBe(200)
  })

  it('falls back to getRandomValues when randomUUID is unavailable', () => {
    const fallbackCrypto = {
      getRandomValues: (array) => globalThis.crypto.getRandomValues(array),
    }
    expect(generateId(fallbackCrypto)).toMatch(UUID_V4_PATTERN)
  })

  it('throws a descriptive error when no secure random source exists', () => {
    expect(() => generateId({})).toThrow(/secure random/i)
  })
})
