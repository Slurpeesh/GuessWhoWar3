export { imagesUnits } from './units'
import { byFilename } from './assets'

export type ImagesBackground =
  | 'bg.png'
  | 'bgTwl.png'
  | 'bgUndead.png'
  | 'bgHorde.png'
  | 'bgNightElf.png'
  | 'bgAlliance.png'

const imagesBackground = byFilename(
  import.meta.glob<string>('/public/assets/img/bg/*.{png,jpg,jpeg}', {
    eager: true,
    query: '?url',
    import: 'default',
  })
) as Record<ImagesBackground, string>

const { 'bg.png': bgMain, 'bgTwl.png': bgTwl, ...bgLobby } = imagesBackground

export { bgLobby, bgMain, bgTwl }
