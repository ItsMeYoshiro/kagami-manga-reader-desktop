export type PreviewRelease = { tag_name: string; html_url: string; prerelease: boolean; published_at?: string; assets?: { name: string }[] }

/** A published installer, not an arbitrary tip commit, is the update boundary. */
export function newestPreview(releases: PreviewRelease[]): PreviewRelease | null {
  return releases.find((release) => release.prerelease && /^preview-[a-f0-9]{12}$/.test(release.tag_name) &&
    release.assets?.some((asset) => /^Kagami-.*-x64\.exe$/i.test(asset.name))) ?? null
}

export function previewIsNewer(tag: string, buildSha: string, currentPublished: string | undefined, newestPublished: string | undefined): boolean {
  if (!/^preview-[a-f0-9]{12}$/.test(tag)) return false
  if (buildSha && tag.endsWith(buildSha.slice(0, 12))) return false
  if (currentPublished && newestPublished) return Date.parse(newestPublished) > Date.parse(currentPublished)
  return true
}
