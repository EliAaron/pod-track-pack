import { PlainFailure } from "./plain-failure";

/**
 * A failure that may pass by itself: the source refused the work for now (e.g. YouTube asking this
 * computer to sign in), so it is worth trying again later. Its message is a plain reason, as a
 * `PlainFailure`'s.
 */
export class RefusedForNowFailure extends PlainFailure {
  constructor(reason: string, options?: ErrorOptions) {
    super(reason, options);
    this.name = "RefusedForNowFailure";
  }
}
