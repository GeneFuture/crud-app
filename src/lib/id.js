const HEX_CHARS = 16
const HEX_BYTE_LENGTH = 2
const UUID_SEGMENT_BOUNDARIES = [8, 12, 16, 20]

function uuidFromBytes(bytes) {
  // Set the version (4) and variant (RFC 4122) bits.
  const versioned = Uint8Array.from(bytes)
  versioned[6] = (versioned[6] & 0x0f) | 0x40
  versioned[8] = (versioned[8] & 0x3f) | 0x80

  const hex = Array.from(versioned, (byte) =>
    byte.toString(HEX_CHARS).padStart(HEX_BYTE_LENGTH, '0'),
  ).join('')

  const segments = []
  let cursor = 0
  for (const boundary of UUID_SEGMENT_BOUNDARIES) {
    segments.push(hex.slice(cursor, boundary))
    cursor = boundary
  }
  segments.push(hex.slice(cursor))
  return segments.join('-')
}

/**
 * Generates a RFC 4122 version-4 UUID.
 *
 * Prefers `crypto.randomUUID` and falls back to `crypto.getRandomValues`
 * so the function keeps working in environments that only expose one of
 * the two APIs.
 *
 * @param {Crypto} [cryptoImpl] - Injectable crypto source (defaults to the global).
 * @returns {string} A random UUID v4 string.
 */
export function generateId(cryptoImpl = globalThis.crypto) {
  if (typeof cryptoImpl?.randomUUID === 'function') {
    return cryptoImpl.randomUUID()
  }
  if (typeof cryptoImpl?.getRandomValues === 'function') {
    return uuidFromBytes(cryptoImpl.getRandomValues(new Uint8Array(16)))
  }
  throw new Error(
    'generateId requires a secure random source (crypto.randomUUID or crypto.getRandomValues)',
  )
}
