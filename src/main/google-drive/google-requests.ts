import { requestAddress } from "../network/web-answers";
import { fetchWebText } from "../network/web-requests";
import { GoogleRefusal, readGoogleRefusal, toGoogleFailure } from "./google-failures";
import { Patience } from "./patience";

/** The statuses of every refusal: Google's answer says why. */
const REFUSAL_STATUSES: readonly number[] = Array.from({ length: 200 }, (_, index) => 400 + index);

/** The status Google refuses with when it doesn't take who asks. */
const NOT_AUTHORIZED_STATUS = 401;

/** Says to Google in whose name the requests are made. */
export interface GoogleAuthorization {
  /** Returns the headers that say it. Fails plainly while nobody is signed in. */
  getHeaders(): Promise<Record<string, string>>;
  /** Called when Google didn't take the headers: the next ones have to be new. */
  noteRefused(): void;
}

/** A request to Google Drive's interface. */
interface GoogleRequest {
  /** "GET" when not given. */
  method?: "POST" | "PATCH" | "DELETE";
  headers?: Record<string, string>;
  /** What goes into the address, by name. */
  parameters?: Record<string, string>;
  /** What is sent, as JSON; nothing when not given. */
  data?: object;
}

/** What Google Drive's interface answered. */
interface GoogleAnswer {
  headers: Headers;
  /** Its content: JSON, or nothing. */
  text: string;
}

/**
 * Sends requests to Google Drive's interface in the name of whoever is signed in. They fail with a
 * `GoogleRefusal`, or a `GoogleOutOfReach` where no answer came.
 */
export class GoogleRequests {
  constructor(private readonly authorization: GoogleAuthorization) {}

  /** Sends a request and returns its answer. One that is refused for the moment is sent again a little later. */
  async ask(url: string, request: GoogleRequest = {}): Promise<GoogleAnswer> {
    const patience = new Patience();
    for (;;) {
      try {
        return await this.askOnce(url, request);
      } catch (error) {
        if (!(error instanceof GoogleRefusal && error.isPassing)) {
          throw error;
        }
        await patience.waitBeforeNextTry(error);
      }
    }
  }

  /**
   * Asks for a file's content; returns the answer that brings it, once that begins.
   *
   * @param signal Stops the answer.
   */
  open(url: string, headers: Record<string, string>, signal: AbortSignal): Promise<Response> {
    return this.authorized(async (authorizationHeaders) => {
      const response = await requestAddress(url, {
        headers: { ...headers, ...authorizationHeaders },
        signal,
      }).catch((error: unknown) => {
        throw toGoogleFailure(error);
      });
      if (!response.ok) {
        throw readGoogleRefusal(response.status, await response.text());
      }
      return response;
    });
  }

  private askOnce(
    url: string,
    { method, headers, parameters, data }: GoogleRequest,
  ): Promise<GoogleAnswer> {
    const query = parameters === undefined ? "" : `?${new URLSearchParams(parameters).toString()}`;
    return this.authorized(async (authorizationHeaders) => {
      const answer = await fetchWebText(`${url}${query}`, {
        method,
        headers: {
          ...(data === undefined ? {} : { "content-type": "application/json; charset=UTF-8" }),
          ...headers,
          ...authorizationHeaders,
        },
        body: data === undefined ? undefined : JSON.stringify(data),
        acceptedStatuses: REFUSAL_STATUSES,
      }).catch((error: unknown) => {
        throw toGoogleFailure(error);
      });
      if (answer.status >= 400) {
        throw readGoogleRefusal(answer.status, answer.text);
      }
      return answer;
    });
  }

  /** Does a request with the headers that say who asks; once more with new ones when Google refuses them. */
  private async authorized<TAnswer>(
    send: (authorizationHeaders: Record<string, string>) => Promise<TAnswer>,
  ): Promise<TAnswer> {
    try {
      return await send(await this.authorization.getHeaders());
    } catch (error) {
      if (!(error instanceof GoogleRefusal && error.status === NOT_AUTHORIZED_STATUS)) {
        throw error;
      }
      this.authorization.noteRefused();
      return send(await this.authorization.getHeaders());
    }
  }
}
