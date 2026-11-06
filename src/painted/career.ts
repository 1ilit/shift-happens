/** Where the blob's day-off request is up to, from just a wish to the final stamp. */
export type RequestStamp =
  'wish' | 'goal' | 'SUBMITTED' | 'PENDING' | 'ESCALATED' | 'APPROVED' | 'DENIED';

/**
 * The blob's career, the whole game long: why he's climbing (he wants to see the sun,
 * and only the corner office has a window), how far his day-off request has got, and
 * who he looked after on the way up.
 * Looking after coworkers is counted quietly; it decides who's there at the end. None
 * of it is shown on screen: the story tells it.
 */
export class Career {
  private stage: RequestStamp | null = null;
  private readonly cared = new Set<string>();

  get request(): RequestStamp | null {
    return this.stage;
  }

  /** The request moves on (or the wish first takes shape). */
  stamp(stage: RequestStamp): void {
    this.stage = stage;
  }

  /** He helped someone (counted once each). */
  helped(who: string): void {
    this.cared.add(who);
  }

  /** Everyone he's helped so far. */
  get helpedWho(): readonly string[] {
    return [...this.cared];
  }
}
