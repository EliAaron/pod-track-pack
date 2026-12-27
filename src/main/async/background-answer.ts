/** A question that takes a while to answer, e.g. one to a web site. */
interface BackgroundQuestion<TAnswer> {
  /** Asks it. What goes wrong is an answer too, so it never fails. */
  ask: () => Promise<TAnswer>;
  /** Returns how long an answer holds until the question is asked again. */
  getHoldingMilliseconds: (answer: TAnswer) => number;
  /** Called when an answer came. */
  onAnswered: () => void;
}

/**
 * The answer to a question that takes a while, for whoever needs one at once: it gives the last answer, and
 * asks again in the background once that one is old.
 */
export class BackgroundAnswer<TAnswer> {
  private latest: { answer: TAnswer; holdsUntilMilliseconds: number } | null = null;
  private runningQuestion: Promise<TAnswer> | null = null;

  constructor(private readonly question: BackgroundQuestion<TAnswer>) {}

  /** Returns the last answer; null until the first one came. */
  read(): TAnswer | null {
    if (this.latest === null || Date.now() >= this.latest.holdsUntilMilliseconds) {
      void this.ask();
    }
    return this.latest?.answer ?? null;
  }

  /** Asks the question now, and returns its answer. */
  ask(): Promise<TAnswer> {
    if (this.runningQuestion === null) {
      const runningQuestion = this.question.ask().then((answer) => {
        // Unless something newer became known meanwhile
        if (this.runningQuestion === runningQuestion) {
          this.note(answer);
          this.question.onAnswered();
        }
        return answer;
      });
      this.runningQuestion = runningQuestion;
    }
    return this.runningQuestion;
  }

  /** Takes an answer that became known without asking. */
  note(answer: TAnswer): void {
    const holdsUntilMilliseconds = Date.now() + this.question.getHoldingMilliseconds(answer);
    this.latest = { answer, holdsUntilMilliseconds };
    this.runningQuestion = null;
  }

  /** Forgets the last answer: it was about something else. */
  forget(): void {
    this.latest = null;
    this.runningQuestion = null;
  }
}
