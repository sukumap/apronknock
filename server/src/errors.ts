/** An error whose message is safe and useful to show to the person. */
export class Oops extends Error {
  statusCode: number
  constructor(statusCode: number, message: string) { super(message); this.statusCode = statusCode }
}
export const must: (ok: unknown, message: string, code?: number) => asserts ok = (ok, message, code = 400) => {
  if (!ok) throw new Oops(code, message)
}
