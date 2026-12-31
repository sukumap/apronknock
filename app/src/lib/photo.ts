import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'

const WIDTH = 1000
/** Lets the person pick a photo and shrinks it. Returns null when they close the picker. */
export async function choosePhoto(): Promise<string | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 })
  const photo = picked.canceled ? undefined : picked.assets[0]
  if (!photo) return null
  const edit = ImageManipulator.manipulate(photo.uri)
  if (!photo.width || photo.width > WIDTH) edit.resize({ width: WIDTH })
  const saved = await (await edit.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true })
  return saved.base64!.replace(/^data:[^,]*,/, '')
}
