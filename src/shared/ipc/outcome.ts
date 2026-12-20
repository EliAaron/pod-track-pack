/**
 * What a request to the main process gives back when it can fail for a reason the user should read (a
 * source that can't be reached, a link that is not recognized): the value, or the reason in plain words.
 */
export type Outcome<TValue> =
  { isSuccess: true; value: TValue } | { isSuccess: false; failureReason: string };
