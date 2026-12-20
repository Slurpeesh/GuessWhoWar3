import type { RootState } from '@/app/store'
import { IRound } from '@/global'
import { createSlice, PayloadAction } from '@reduxjs/toolkit'

import { FIRST_ROUND, ROUND_DURATION_SECONDS } from '@/app/lib/constants'

export interface IRoundSlice {
  value: IRound
}

function createInitialRound(): IRound {
  return {
    currentRound: FIRST_ROUND,
    chosenUnit: '',
    timeLeft: ROUND_DURATION_SECONDS,
    started: false,
    soundUrl: null,
    rightAnswer: '',
  }
}

const initialState: IRoundSlice = { value: createInitialRound() }

export const roundSlice = createSlice({
  name: 'round',
  initialState,
  reducers: {
    setRound: (state, action: PayloadAction<number>) => {
      state.value.currentRound = action.payload
    },
    setChosenUnit: (state, action: PayloadAction<string>) => {
      state.value.chosenUnit = action.payload
    },
    setTimeLeft: (state, action: PayloadAction<number>) => {
      state.value.timeLeft = action.payload
    },
    setRoundStarted: (state, action: PayloadAction<boolean>) => {
      state.value.started = action.payload
    },
    setRoundSound: (state, action: PayloadAction<string>) => {
      state.value.soundUrl = action.payload
    },
    setRightAnswer: (state, action: PayloadAction<string>) => {
      state.value.rightAnswer = action.payload
    },
    setRoundInit: (state) => {
      state.value = createInitialRound()
    },
  },
})

export const {
  setRound,
  setChosenUnit,
  setTimeLeft,
  setRoundStarted,
  setRoundSound,
  setRightAnswer,
  setRoundInit,
} = roundSlice.actions
export const selectRound = (state: RootState) => state.round.value
export default roundSlice.reducer
