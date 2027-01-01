/**
 * The only reasons for hiding a review. They follow the US rule on consumer reviews (16 CFR 465.7), which doesn't let a business
 * hide reviews for being negative. Use them the same way for good and bad reviews. A lawyer should check this list.
 */
export const HIDE_REASONS = [
  { key: 'abusive', label: 'Abusive, threatening or obscene' },
  { key: 'hate', label: 'Discriminates against someone' },
  { key: 'private', label: 'Shares someone’s private information' },
  { key: 'false', label: 'Clearly false or misleading' },
  { key: 'fake', label: 'Probably not written about a real visit' },
  { key: 'unrelated', label: 'Nothing to do with the cook or the visit' },
] as const
export const HIDE_KEYS = HIDE_REASONS.map(r => r.key)
export const hideReason = (key: string) => HIDE_REASONS.find(r => r.key === key)?.label ?? ''

/** What the client and the cook of a visit see of its review. */
export interface VisitReview {
  stars: number; body: string; /** The cook's public answer. */ reply: string
  /** Why the team hid it, or empty while everyone can read it. */
  hidden: string
  /** open: the team still has to look. done: the team has decided, so the cook can't ask again about the same text. */
  looked: '' | 'open' | 'done'
}
/** A review on the team's page. */
export interface TeamReview extends VisitReview { id: number; cook: string; by: string; at: string; ask: string }
