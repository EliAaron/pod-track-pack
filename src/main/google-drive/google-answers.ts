import type { z } from "zod";
import { PlainFailure } from "../failures/plain-failure";

/** Reads what Google answered, by the schema of what was asked for. Fails plainly for anything else. */
export function readGoogleAnswer<TAnswer>(
  schema: z.ZodType<TAnswer, unknown>,
  answerText: string,
): TAnswer {
  const answer = schema.safeParse(parseGoogleAnswer(answerText));
  if (!answer.success) {
    throw new PlainFailure("Google gave an answer that can't be read.", { cause: answer.error });
  }
  return answer.data;
}

/** Returns what an answer's text says as JSON; undefined where it isn't any. */
export function parseGoogleAnswer(answerText: string): unknown {
  try {
    return JSON.parse(answerText) as unknown;
  } catch {
    return undefined;
  }
}
