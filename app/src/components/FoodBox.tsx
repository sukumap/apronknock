import { memo, useId } from 'react'
import { View } from 'react-native'
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg'

type Look = [base: string, a: string, b: string, shape: 'dot' | 'bar' | 'ring' | 'wave']
const LOOKS: Look[] = [
  ['#d98f2b', '#f7d774', '#b3341d', 'dot'], ['#f3ead6', '#3a2030', '#d8442a', 'dot'], ['#b8381f', '#f6dc93', '#5f8f3a', 'bar'],
  ['#c4692a', '#f0b66a', '#5f8f3a', 'ring'], ['#4f7a35', '#86ab52', '#f3ead6', 'bar'], ['#e3b765', '#c98d35', '#5f8f3a', 'wave'],
  ['#8a5a2c', '#f8efd8', '#4f7a35', 'ring'], ['#f0cd62', '#fff3c4', '#5f8f3a', 'dot'], ['#547a37', '#fbf3dd', '#d8442a', 'ring'],
  ['#f6e7b4', '#e0802d', '#5f8f3a', 'bar'], ['#d9512c', '#f2a03d', '#5f8f3a', 'dot'], ['#e2a12b', '#f6cf6d', '#5f8f3a', 'wave'],
]
/** The same dish name always gets the same picture. */
const lookOf = (name: string) => LOOKS[[...name.toLowerCase()].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % LOOKS.length]!

/** A drawn container of food, standing in for a photo. */
export const FoodBox = memo(function FoodBox({ name, size }: { name: string; size?: number }) {
  const [base, a, b, shape] = lookOf(name), id = `box${useId().replace(/\W/g, '')}`
  return (
    <View aria-hidden style={size ? { width: size, aspectRatio: 120 / 92 } : { width: '100%', aspectRatio: 120 / 92 }}>
      <Svg viewBox="0 0 120 92" width="100%" height="100%">
        <Defs><ClipPath id={id}><Rect x="11" y="11" width="98" height="70" rx="13" /></ClipPath></Defs>
        <Rect x="6" y="8" width="112" height="84" rx="20" fill="#2a0f28" opacity={0.22} />
        <Rect x="2" y="2" width="114" height="86" rx="19" fill="#eef4f5" />
        <Rect x="11" y="11" width="98" height="70" rx="13" fill={base} />
        <G clipPath={`url(#${id})`}>
          {Array.from({ length: 22 }, (_, i) => {
            const x = 20 + ((i * 37) % 82), y = 20 + ((i * 23) % 54), fill = i % 3 ? a : b, turn = `rotate(${(i * 47) % 180} ${x} ${y})`
            if (shape === 'dot') return <Circle key={i} cx={x} cy={y} r={3.2 + (i % 3)} fill={fill} />
            if (shape === 'ring') return i % 2 ? null : <Rect key={i} x={x - 7} y={y - 6} width={i % 3 ? 14 : 9} height={i % 3 ? 12 : 9} rx="4" fill={fill} transform={turn} />
            if (shape === 'bar') return <Rect key={i} x={x - 7} y={y - 2.5} width="14" height="5" rx="2.5" fill={fill} transform={turn} />
            return <Path key={i} d={`M${x - 14} ${y}q7 -9 14 0t14 0`} fill="none" stroke={fill} strokeWidth={i % 3 ? 3 : 2.4} strokeLinecap="round" />
          })}
          <Path d="M11 11h98v9h-89v61h-9z" fill="#2a0f28" opacity={0.16} />
        </G>
        <Path d="M100 5q11 0 12 12" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      </Svg>
    </View>
  )
})
