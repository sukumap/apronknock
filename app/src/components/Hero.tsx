import { useRouter } from 'expo-router'
import type { ReactNode } from 'react'
import { Image, Platform, StyleSheet, View } from 'react-native'
import type { ImageSourcePropType } from 'react-native'
import Svg, { Circle, Path, Rect } from 'react-native-svg'
import { look, round } from '../lib/theme'
import { Rolling } from './Rolling'
import type { Picture } from './Rolling'
import { Button, Row, Stack, T } from './ui'

const ROLL: Picture[] = [
  { photo: require('../../assets/home/rolling-pin.jpg'), alt: 'Hands rolling out yellow dough with a wooden rolling pin', caption: 'Dough, rolled by hand' },
  { photo: require('../../assets/home/carrots.jpg'), alt: 'Bunches of fresh carrots', caption: 'Carrots from a market in Ann Arbor' },
  { photo: require('../../assets/home/peppers.jpg'), alt: 'Hands cutting red peppers on a board in a home kitchen', caption: 'Peppers, cut fresh' },
  { photo: require('../../assets/home/wok.jpg'), alt: 'Vegetables frying in a wok with a wooden spoon', caption: 'A quick turn in the wok' },
  { photo: require('../../assets/home/ravioli.jpg'), alt: 'Rows of fresh ravioli on a wooden board', caption: 'Ravioli, ready for the pot' },
  { photo: require('../../assets/home/dinner.jpg'), alt: 'A family table with bread rolls, meat and side dishes', caption: 'Dinner at your own table' },
  { photo: require('../../assets/home/spices.jpg'), alt: 'Small bowls of spices, herbs and chopped onion on a tray', caption: 'Spices, ready to go in' },
]
const h = look.hero, TITLE = 'Come home to the smell of dinner'
const PLATES: [ImageSourcePropType, string][] = [
  [require('../../assets/dishes/biryani.jpg'), 'Biryani'], [require('../../assets/dishes/tacos.jpg'), 'Tacos'], [require('../../assets/dishes/pho.jpg'), 'Pho'], [require('../../assets/dishes/jollof.jpg'), 'Jollof rice'], [require('../../assets/dishes/greek-salad.jpg'), 'Greek salad'],
]
const Photo = ({ of: [photo, name], style }: { of: [ImageSourcePropType, string]; style: object }) => <Image role="img" source={photo} alt={name} aria-label={name} resizeMode="cover" style={style} />

function Words({ size, center, maxWidth = 440, title }: { size: number; center?: boolean; maxWidth?: number; /** How wide the title may be, so that it breaks in a good place. */ title?: number }) {
  const go = useRouter(), textAlign = center ? 'center' as const : undefined
  return (
    <>
      <T size="hero" color={h.title} style={{ fontSize: size, lineHeight: Math.round(size * 1.06), textAlign, maxWidth: title }}>{TITLE}</T>
      <T color={h.text} style={{ fontSize: 18, lineHeight: 28, maxWidth, textAlign }}>A cook comes to your kitchen, makes the dishes you chose, and leaves them in your fridge for the next two days.</T>
      <Row style={{ gap: 18 }}>
        <Button label="Find a cook" onPress={() => go.push('/cooks')} style={{ backgroundColor: h.button, borderColor: h.button }} kind="main" ink={h.onButton} />
        <Button label="Cook with us" kind="quiet" ink={h.text} onPress={() => go.push('/cook-with-us')} />
      </Row>
    </>
  )
}
/** The first part of the home page. Each look arranges the same words and pictures in its own way. */
export function Hero({ wide, edge }: { wide: boolean; edge: number }) {
  const roll = (style: object, over?: ReactNode) => <Rolling pictures={ROLL} first={h.first} style={style} over={over} />, pad = { paddingHorizontal: edge }
  if (h.kind === 'market') return (
    <View style={[{ backgroundColor: h.bg, paddingVertical: wide ? 48 : 18, gap: wide ? 44 : 24, flexDirection: wide ? 'row' : 'column-reverse', alignItems: wide ? 'center' : 'stretch' }, pad]}>
      <Stack gap={20} style={wide ? { flex: 1 } : { paddingBottom: 12 }}><Words size={wide ? 62 : 42} /></Stack>
      <View style={wide ? { flex: 1.15, gap: 12 } : { gap: 10 }}>
        {roll({ height: wide ? 300 : 210, borderRadius: round(14) })}
        <View style={{ flexDirection: 'row', gap: wide ? 12 : 10 }}>{[PLATES[4]!, PLATES[2]!, PLATES[1]!].map(x => <Photo key={x[1]} of={x} style={{ flex: 1, height: wide ? 140 : 84, borderRadius: round(14) }} />)}</View>
      </View>
    </View>)
  if (h.kind === 'cover') return (
    <View style={[{ backgroundColor: h.bg, paddingTop: wide ? 44 : 26, gap: wide ? 34 : 24 }, pad]}>
      <Stack gap={18} style={{ alignItems: 'center' }}><Words size={wide ? 68 : 42} center maxWidth={560} title={660} /></Stack>
      {roll({ height: wide ? 460 : 260 })}
    </View>)
  if (h.kind === 'night') return (
    <View style={{ backgroundColor: h.bg, height: wide ? 620 : 590 }}>
      {roll(StyleSheet.absoluteFill, <View style={[StyleSheet.absoluteFill, shade(wide ? 'linear-gradient(90deg, rgba(8,18,15,0.94) 24%, rgba(8,18,15,0) 70%)' : 'linear-gradient(0deg, rgba(8,18,15,0.96) 45%, rgba(8,18,15,0) 85%)')]} />)}
      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { justifyContent: wide ? 'center' : 'flex-end', paddingBottom: wide ? 0 : 74 }, pad]}><Stack gap={wide ? 24 : 16} style={{ maxWidth: 560, alignItems: 'flex-start' }}><Words size={wide ? 70 : 42} /></Stack></View>
    </View>)
  if (h.kind === 'poster') return (
    <View style={{ backgroundColor: h.bg, paddingTop: wide ? 44 : 24 }}>
      <View style={[{ gap: wide ? 20 : 16 }, pad]}><Words size={wide ? 92 : 52} maxWidth={620} title={820} /></View>
      <View style={[{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: wide ? 34 : 24, marginBottom: wide ? -70 : -36, zIndex: 1 }, pad]}>
        {PLATES.slice(0, wide ? 5 : 3).map(x => <Photo key={x[1]} of={x} style={{ width: wide ? 200 : 106, height: wide ? 200 : 106, borderRadius: 100, borderWidth: wide ? 7 : 5, borderColor: '#ffffff' }} />)}
      </View>
      {roll({ height: wide ? 420 : 280 })}
    </View>)
  if (h.kind === 'arch') return (
    <View style={{ backgroundColor: h.bg }}>
      <View style={[{ flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'flex-end' : 'stretch', gap: wide ? 60 : 26, paddingTop: wide ? 44 : 30 }, pad]}>
        <Stack gap={20} style={wide ? { flex: 1, alignSelf: 'center', paddingBottom: 30 } : undefined}><Words size={wide ? 66 : 44} /></Stack>
        {roll({ width: wide ? 460 : '100%', height: wide ? 500 : 330, borderTopLeftRadius: 230, borderTopRightRadius: 230 })}
      </View>
      <Tiles />
    </View>)
  return (
    <View style={{ backgroundColor: h.bg, flexDirection: wide ? 'row' : 'column-reverse', justifyContent: 'flex-end' }}>
      <View style={wide ? { width: '44%' } : undefined}>
        <Stack gap={20} style={wide ? [s.words, { paddingLeft: edge, paddingRight: 40, paddingVertical: 64 }] : [s.words, { paddingTop: 26, paddingBottom: 34 }]}><Words size={wide ? 58 : 40} /></Stack>
      </View>
      {roll(wide ? { width: '56%', minHeight: 540 } : { width: '100%', aspectRatio: 1.25 })}
    </View>
  )
}
/** Darkens a picture so that words can be read on it. The website and the phone apps call this differently. */
const shade = (image: string) => (Platform.OS === 'web' ? { backgroundImage: image } : { experimental_backgroundImage: image }) as object
/** A row of painted kitchen tiles. */
const Tiles = () => (
  <View aria-hidden style={{ height: 64, flexDirection: 'row', overflow: 'hidden', backgroundColor: '#ffffff' }}>
    {Array.from({ length: 40 }, (_, i) => (
      <Svg key={i} width={64} height={64} viewBox="0 0 64 64" style={{ flexShrink: 0 }}>
        <Rect x={1} y={1} width={62} height={62} fill={i % 2 ? '#e9f0ff' : '#ffffff'} />
        <Path d="M1 1h18A18 18 0 0 1 1 19zM63 1v18A18 18 0 0 1 45 1zM63 63H45a18 18 0 0 1 18-18zM1 63V45a18 18 0 0 1 18 18z" fill="#1b43bd" />
        <Path d="M32 10c7 8 7 14 0 22c-7-8-7-14 0-22zM32 54c7-8 7-14 0-22c-7 8-7 14 0 22zM10 32c8-7 14-7 22 0c-8 7-14 7-22 0zM54 32c-8-7-14-7-22 0c8 7 14 7 22 0z" fill="#1b43bd" />
        <Circle cx={32} cy={32} r={5} fill="#ffe04d" />
      </Svg>))}
  </View>
)
const s = StyleSheet.create({ words: { width: '100%', paddingHorizontal: 18, justifyContent: 'center', flexGrow: 1 } })
