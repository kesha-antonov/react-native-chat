import { getCurrentLocation, takePhoto } from '../attachments/buildMessages'

const mockCamera = jest.fn()
const mockPosition = jest.fn()
const mockAskCamera = jest.fn()
const mockAskLocation = jest.fn()
const mockCameraPermission = jest.fn()
const mockLocationPermission = jest.fn()

jest.mock('expo-image-picker', () => ({
  getCameraPermissionsAsync: () => mockCameraPermission(),
  requestCameraPermissionsAsync: () => mockAskCamera(),
  launchCameraAsync: () => mockCamera(),
}), { virtual: true })
jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: () => mockLocationPermission(),
  requestForegroundPermissionsAsync: () => mockAskLocation(),
  getCurrentPositionAsync: () => mockPosition(),
}), { virtual: true })

it('opens the camera and gets a location without asking again when allowed', async () => {
  mockCameraPermission.mockResolvedValue({ granted: true })
  mockLocationPermission.mockResolvedValue({ status: 'granted' })
  mockCamera.mockResolvedValue({ canceled: true })
  mockPosition.mockResolvedValue({ coords: { latitude: 1, longitude: 2 } })

  await takePhoto()
  expect(mockCamera).toHaveBeenCalledTimes(1)
  expect(await getCurrentLocation()).toMatchObject({ status: 'located' })
  expect(mockAskCamera).not.toHaveBeenCalled()
  expect(mockAskLocation).not.toHaveBeenCalled()
})

it('still asks when needed and respects a refusal', async () => {
  mockCameraPermission.mockResolvedValue({ granted: false })
  mockLocationPermission.mockResolvedValue({ status: 'undetermined' })
  mockAskCamera.mockResolvedValue({ granted: false })
  mockAskLocation.mockResolvedValue({ status: 'denied' })

  expect(await takePhoto()).toEqual([])
  expect(await getCurrentLocation()).toEqual({ status: 'denied' })
  expect(mockAskCamera).toHaveBeenCalledTimes(1)
  expect(mockAskLocation).toHaveBeenCalledTimes(1)
  expect(mockCamera).not.toHaveBeenCalled()
  expect(mockPosition).not.toHaveBeenCalled()
})
