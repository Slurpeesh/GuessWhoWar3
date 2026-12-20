declare module '*.mp3'
declare module '*.jpg'
declare module '*.jpeg'
declare module '*.png'

export interface IRoomConfig {
  id: string
  rounds: number
  maxPlayers: number
  roundDuration: number
}

export interface IPlayer {
  id: string
  name: string
  role: 'host' | 'player'
  points: number
}

export interface IRound {
  currentRound: number
  chosenUnit: string
  timeLeft: number
  started: boolean
  soundUrl: string | null
  rightAnswer: string
}

interface IGuesses {
  socketId: string
  isCorrect: boolean | null
}

export type IStage = 'init' | 'lobby' | 'game' | 'results'
