jest.mock('expo-secure-store', () => {
  let saved: string | null = 'test-session'
  return { getItemAsync: async () => saved, setItemAsync: async (_k: string, v: string) => { saved = v }, deleteItemAsync: async () => { saved = null } }
})
jest.mock('expo-font', () => ({ useFonts: () => [true, null], isLoaded: () => true, loadAsync: async () => {} }))
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: async () => ({ canceled: false, assets: [{ uri: 'file:///dish.heic', width: 4000, height: 3000 }] }) }))
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: { manipulate: () => { const c = { resize: () => c, renderAsync: async () => ({ saveAsync: async () => ({ base64: 'cGhvdG8=' }) }) }; return c } },
}))
