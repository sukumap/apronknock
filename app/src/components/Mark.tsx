import Svg, { Path } from 'react-native-svg'
import { useTheme } from '../lib/theme'

/** The logo without the name: an apron hanging on a front door. The same drawing is in assets/logo. */
export function Mark({ size = 34 }: { size?: number }) {
  const c = useTheme()
  return (
    <Svg width={size * 76 / 92} height={size} viewBox="12 4 76 92" aria-hidden>
      <Path fill={c.act} d="M12 92V42a38 38 0 0 1 76 0V92a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4Z" />
      <Path fill="none" stroke={c.bar} strokeWidth={5} d="M37 43V29a13 13 0 0 1 26 0V43" />
      <Path fill="none" stroke={c.bar} strokeWidth={4.5} strokeLinecap="round" d="M28 60C22 60 19 64 20 72M72 60C78 60 81 64 80 72" />
      <Path fill={c.bar} d="M34 41H66C66 50 69 55 74 57V83a5 5 0 0 1-5 5H31a5 5 0 0 1-5-5V57C31 55 34 50 34 41Z" />
      <Path fill={c.saffron} d="M36 62H64V74a5 5 0 0 1-5 5H41a5 5 0 0 1-5-5Z" />
    </Svg>
  )
}
