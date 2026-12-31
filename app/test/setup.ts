jest.mock('expo-secure-store', () => {
  let saved: string | null = 'test-session'
  return { getItemAsync: async () => saved, setItemAsync: async (_k: string, v: string) => { saved = v }, deleteItemAsync: async () => { saved = null } }
})
jest.mock('expo-font', () => ({ useFonts: () => [true, null], isLoaded: () => true, loadAsync: async () => {} }))
