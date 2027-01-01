import { Field } from './ui'

export const isZip = (v: string) => /^\d{5}$/.test(v)
export const ZipField = ({ value, onChange, help }: { value: string; onChange(v: string): void; help?: string }) => (
  <Field label="ZIP code" value={value} onChangeText={v => onChange(v.replace(/\D/g, ''))} placeholder="48084" inputMode="numeric" autoComplete="postal-code" maxLength={5} box={{ width: 104 }} help={help} />
)
