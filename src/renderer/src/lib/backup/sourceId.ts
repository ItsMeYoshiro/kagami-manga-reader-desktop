/**
 * Deterministic Mihon/Tachiyomi source ID derivation.
 *
 * HttpSource computes its 63-bit ID from `MD5("${name.toLowerCase()}/${lang}/${versionId}")`
 * (first 8 bytes, big-endian, sign bit cleared). Computing the same hash over
 * the repository extension catalog lets Kagami recover both the name and the
 * exact extension package for missing library sources without installing them.
 */

const K = new Uint32Array([
  0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee, 0xf57c0faf, 0x4787c62a, 0xa8304613, 0xfd469501,
  0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be, 0x6b901122, 0xfd987193, 0xa679438e, 0x49b40821,
  0xf61e2562, 0xc040b340, 0x265e5a51, 0xe9b6c7aa, 0xd62f105d, 0x02441453, 0xd8a1e681, 0xe7d3fbc8,
  0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed, 0xa9e3e905, 0xfcefa3f8, 0x676f02d9, 0x8d2a4c8a,
  0xfffa3942, 0x8771f681, 0x6d9d6122, 0xfde5380c, 0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70,
  0x289b7ec6, 0xeaa127fa, 0xd4ef3085, 0x04881d05, 0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665,
  0xf4292244, 0x432aff97, 0xab9423a7, 0xfc93a039, 0x655b59c3, 0x8f0ccc92, 0xffeff47d, 0x85845dd1,
  0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1, 0xf7537e82, 0xbd3af235, 0x2ad7d2bb, 0xeb86d391,
])

const S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
]

const encoder = new TextEncoder()

/** Pure-JS RFC 1321 MD5 so the renderer needs no Node crypto or extra dep. */
function md5Bytes(input: string): Uint8Array {
  const bytes = encoder.encode(input)
  const bitLen = bytes.length * 8
  const paddedLen = (((bytes.length + 8) >> 6) + 1) << 6
  const buf = new Uint8Array(paddedLen)
  buf.set(bytes)
  buf[bytes.length] = 0x80

  const view = new DataView(buf.buffer)
  view.setUint32(paddedLen - 8, bitLen >>> 0, true)
  view.setUint32(paddedLen - 4, Math.floor(bitLen / 0x100000000), true)

  let a0 = 0x67452301
  let b0 = 0xefcdab89
  let c0 = 0x98badcfe
  let d0 = 0x10325476

  for (let offset = 0; offset < paddedLen; offset += 64) {
    let a = a0
    let b = b0
    let c = c0
    let d = d0

    for (let i = 0; i < 64; i++) {
      let f: number
      let g: number
      if (i < 16) {
        f = (b & c) | (~b & d)
        g = i
      } else if (i < 32) {
        f = (d & b) | (~d & c)
        g = (5 * i + 1) & 15
      } else if (i < 48) {
        f = b ^ c ^ d
        g = (3 * i + 5) & 15
      } else {
        f = c ^ (b | ~d)
        g = (7 * i) & 15
      }

      const word = view.getUint32(offset + g * 4, true)
      const sum = (a + f + K[i] + word) >>> 0
      const shift = S[i]
      const rotated = ((sum << shift) | (sum >>> (32 - shift))) >>> 0
      a = d
      d = c
      c = b
      b = (b + rotated) >>> 0
    }

    a0 = (a0 + a) >>> 0
    b0 = (b0 + b) >>> 0
    c0 = (c0 + c) >>> 0
    d0 = (d0 + d) >>> 0
  }

  const out = new Uint8Array(16)
  const outView = new DataView(out.buffer)
  outView.setUint32(0, a0, true)
  outView.setUint32(4, b0, true)
  outView.setUint32(8, c0, true)
  outView.setUint32(12, d0, true)
  return out
}

const MAX_SOURCE_ID = 0x7fffffffffffffffn

/** Computes Mihon/Suwayomi's 63-bit numeric source ID for (name, lang, versionId). */
export function deriveMihonSourceId(name: string, lang: string, versionId = 1): string {
  const digest = md5Bytes(`${name.toLowerCase()}/${lang}/${versionId}`)
  let id = 0n
  for (let i = 0; i < 8; i++) {
    id = (id << 8n) | BigInt(digest[i])
  }
  return (id & MAX_SOURCE_ID).toString()
}

const VERSION_IDS = [1, 2, 3, 4, 5] as const
const MULTI_LANG_PROBES = ['all', 'en', 'pt-BR', 'ar', 'es', 'fr', 'id', 'ja', 'ko', 'zh', 'ru', 'de', 'it'] as const

/**
 * Matches uninstalled repository extensions to missing library `sourceId`s via
 * Mihon's deterministic ID hash. Short-circuits when nothing is missing.
 */
export function matchExtensionsBySourceId<
  T extends { name: string; lang: string; isInstalled: boolean },
>(
  extensions: readonly T[],
  missingIds: ReadonlySet<string>,
): Map<string, T> {
  const matched = new Map<string, T>()
  if (missingIds.size === 0) return matched

  for (const ext of extensions) {
    if (ext.isInstalled) continue
    const langs = ext.lang === 'all' ? MULTI_LANG_PROBES : [ext.lang]
    for (const lang of langs) {
      for (const versionId of VERSION_IDS) {
        const id = deriveMihonSourceId(ext.name, lang, versionId)
        if (missingIds.has(id) && !matched.has(id)) {
          matched.set(id, ext)
          if (matched.size === missingIds.size) return matched
        }
      }
    }
  }
  return matched
}
