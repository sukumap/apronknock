import * as SecureStore from 'expo-secure-store'

/** Phones keep the sign-in in the system keychain. The web version of this file is store.web.ts. */
export const readToken = () => SecureStore.getItemAsync('session')
export const saveToken = (t: string | null) => (t ? SecureStore.setItemAsync('session', t) : SecureStore.deleteItemAsync('session'))
