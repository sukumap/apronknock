import { STATES } from '@cook/shared'
import { Field } from './ui'

export const isState = (v: string) => Object.hasOwn(STATES, v)
export const StateField = ({ value, onChange, any }: { value: string; onChange(v: string): void; any?: boolean }) => (
  <Field label="State" value={value} onChangeText={v => onChange(v.replace(/[^a-z]/gi, '').toUpperCase())} placeholder={any ? 'Any' : 'MI'} maxLength={2}
    autoCapitalize="characters" autoCorrect={false} box={{ width: 84 }} help={value.length === 2 && !isState(value) ? 'Not a state' : undefined} />
)
