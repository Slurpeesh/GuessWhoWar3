export function byFilename(files: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1), url])
  )
}
