import { createHash, randomBytes } from "node:crypto";
import { shell } from "electron";
import { PlainFailure, StoppedOnRequest } from "../failures/plain-failure";
import { openAnswerPage } from "./answer-page";

/** How long the user may take on Google's page. */
const SIGN_IN_TIMEOUT_MILLISECONDS = 10 * 60 * 1000;

/** What Google's page is to ask the user. */
interface SignInQuestion {
  /** The address of Google's page. */
  signInPage: string;
  /** The app that asks, by the id it is registered with. */
  clientId: string;
  /** What the app may do then, in Google's terms. */
  scope: string;
  /** The e-mail address of the account to suggest; empty for none. */
  suggestedAccount: string;
}

/** What Google's page answered, with what it is exchanged for a permission. */
export interface SignInAnswer {
  code: string;
  /** Proves that whoever has the code is who asked for it. */
  codeVerifier: string;
  /** The address the browser was sent to with the code. */
  redirectAddress: string;
}

/**
 * Has the user sign in on Google's page, which opens in the browser, and agree there. Fails plainly when they
 * refuse, or don't answer for long.
 *
 * @param signal Gives the question up (it then fails with `StoppedOnRequest`).
 */
export async function askForSignIn(
  question: SignInQuestion,
  signal: AbortSignal,
): Promise<SignInAnswer> {
  const [state, codeVerifier] = [createRandomText(), createRandomText()];
  const answerPage = await openAnswerPage({
    isAnswer: (parameters) => parameters.get("state") === state,
    writeMessage: (parameters) =>
      parameters.has("code")
        ? "Signed in. You can close this page."
        : "Not signed in. You can close this page.",
  });
  try {
    const { address: redirectAddress } = answerPage;
    await shell.openExternal(writePageAddress(question, { state, codeVerifier, redirectAddress }));
    const parameters = await waitForAnswer(answerPage.answer, signal);
    const code = parameters.get("code");
    if (code === null) {
      throw new PlainFailure("Google Drive access wasn't allowed.");
    }
    return { code, codeVerifier, redirectAddress };
  } finally {
    answerPage.close();
  }
}

/** Returns a text nobody can guess. */
function createRandomText(): string {
  return randomBytes(48).toString("base64url");
}

/** Writes the address of Google's page with all that it is asked for. */
function writePageAddress(
  { signInPage, clientId, scope, suggestedAccount }: SignInQuestion,
  { state, codeVerifier, redirectAddress }: Omit<SignInAnswer, "code"> & { state: string },
): string {
  const address = new URL(signInPage);
  address.search = new URLSearchParams([
    ["client_id", clientId],
    ["redirect_uri", redirectAddress],
    ["response_type", "code"],
    ["scope", scope],
    ["code_challenge", createHash("sha256").update(codeVerifier).digest("base64url")],
    ["code_challenge_method", "S256"],
    ["state", state],
    // Without it Google gives a lasting permission only the first time
    ["prompt", "consent"],
    ...(suggestedAccount === "" ? [] : [["login_hint", suggestedAccount]]),
  ]).toString();
  return address.href;
}

/** Waits for the page's answer, until the signal or the time limit ends that. */
function waitForAnswer(
  answer: Promise<URLSearchParams>,
  signal: AbortSignal,
): Promise<URLSearchParams> {
  if (signal.aborted) {
    return Promise.reject(new StoppedOnRequest());
  }
  return new Promise((resolve, reject) => {
    const timeLimit = AbortSignal.timeout(SIGN_IN_TIMEOUT_MILLISECONDS);
    signal.addEventListener("abort", () => reject(new StoppedOnRequest()), { once: true });
    timeLimit.addEventListener(
      "abort",
      () => reject(new PlainFailure("Nobody signed in within 10 minutes.")),
      { once: true },
    );
    answer.then(resolve, reject);
  });
}
