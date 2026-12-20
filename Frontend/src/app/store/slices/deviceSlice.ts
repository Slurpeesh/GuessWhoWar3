import type { RootState } from '@/app/store'
import { createSlice, PayloadAction } from '@reduxjs/toolkit'

const devices = ['mobile', 'tablet', 'desktop'] as const
type Device = typeof devices[number]

const queries: Record<Device, string> = {
  mobile: '(max-width: 449.999px)',
  tablet: '(min-width: 450px) and (max-width: 1099.999px)',
  desktop: '(min-width: 1100px)',
}

export function defineDevice(matches: boolean[]): Device {
  const device = devices.find((_, index) => matches[index])
  if (!device) throw new Error('No device was defined')
  return device
}

export const mediaDeviceQueries = {
  mobile: matchMedia(queries.mobile),
  tablet: matchMedia(queries.tablet),
  desktop: matchMedia(queries.desktop),
}
export const mediaDeviceQueriesList = devices.map((device) => mediaDeviceQueries[device])

const matches = mediaDeviceQueriesList.map((query) => query.matches)

const initialDevice: Device = defineDevice(matches)

export interface IDeviceState {
  value: Device
}

const initialState: IDeviceState = {
  value: initialDevice,
}

export const deviceSlice = createSlice({
  name: 'device',
  initialState,
  reducers: {
    setDevice: (state, action: PayloadAction<Device>) => {
      state.value = action.payload
    },
  },
})

export const { setDevice } = deviceSlice.actions
export const selectDevice = (state: RootState) => state.device.value
export default deviceSlice.reducer
