/**
 * The final review, shared between the beach and the corner office (where it happens): what you
 * picked.
 */
let decision: 'none' | 'dayoff' = 'none';

export const reviewDecision = (): typeof decision => decision;

export function setReviewDecision(to: typeof decision): void {
  decision = to;
}
