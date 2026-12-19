import { byFilename } from './assets'

type AnnounceSounds =
  | 'end.mp3'
  | 'introSpeech.mp3'
  | 'roundStart.mp3'
  | 'timesUp.mp3'
  | 'countdown.mp3'
  | 'dissapointEnd.mp3'

const announceSounds = byFilename(
  import.meta.glob<string>('/public/assets/sound/*.mp3', {
    eager: true,
    query: '?url',
    import: 'default',
  })
) as Record<AnnounceSounds, string>

export default announceSounds
