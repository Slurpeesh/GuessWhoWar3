import { socket } from '@/app/socket'
import type { RootState } from '@/app/store'
import { createSlice, PayloadAction } from '@reduxjs/toolkit'

export interface IConnectedSlice {
  value: boolean
}

const initialState: IConnectedSlice = {
  value: socket.connected,
}

export const isConnectedSlice = createSlice({
  name: 'isConnected',
  initialState,
  reducers: {
    setConnected: (state, action: PayloadAction<boolean>) => {
      state.value = action.payload
    },
  },
})

export const { setConnected } = isConnectedSlice.actions
export const selectIsConnected = (state: RootState) => state.isConnected.value
export default isConnectedSlice.reducer
