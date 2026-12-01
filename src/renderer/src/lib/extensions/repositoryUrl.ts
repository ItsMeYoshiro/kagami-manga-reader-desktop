/** Normalize an extension store URL without guessing a repository's branch. */
export function normalizeRepositoryUrl(input: string): string {
  const raw = input.trim()
  if (raw.length === 0 || raw.length > 2048) throw new Error('A repository index URL is required.')

  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error('Enter a full HTTPS URL to an index.pb or index.json file.')
  }
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('Only HTTPS repository indexes without embedded credentials are supported.')
  }

  // GitHub's /blob/ and /raw/ links are convenient to copy from the address
  // bar, but Suwayomi must fetch the file content, not its GitHub HTML page.
  if (url.hostname === 'github.com') {
    const parts = url.pathname.split('/').filter(Boolean)
    if (parts.length >= 5 && (parts[2] === 'blob' || parts[2] === 'raw')) {
      url = new URL(`https://raw.githubusercontent.com/${parts[0]}/${parts[1]}/${parts.slice(3).join('/')}`)
    }
  }

  if (!/\/(?:index\.pb|index(?:\.min)?\.json|repo\.json)$/i.test(url.pathname)) {
    throw new Error('Paste the repository index file URL (index.pb, index.json or repo.json).')
  }
  url.hash = ''
  return url.toString()
}
