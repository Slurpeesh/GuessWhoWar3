import { byFilename } from './assets'

export const imagesUnits = byFilename(
  import.meta.glob<string>('/public/assets/img/units/*.{png,jpg,jpeg}', {
    eager: true,
    query: '?url',
    import: 'default',
  })
)
