import { APP_NAME } from "@shared/app-info/app-name";

/** Props of `PartUnavailableMessage`. */
interface PartUnavailableMessageProps {
  /** What couldn't be shown, as the sentence's subject, e.g. "This screen". */
  partLabel: string;
}

/**
 * A calm note in the place of a part that failed to draw (the fallback of an `ErrorBoundary`), saying
 * that the rest of the app keeps working.
 */
export function PartUnavailableMessage({ partLabel }: PartUnavailableMessageProps) {
  return (
    <div className="flex h-full min-h-24 animate-in items-center justify-center p-6 text-center text-sm text-muted-foreground fade-in">
      {partLabel} ran into a problem and can&apos;t be shown right now. The rest of {APP_NAME} keeps
      working.
    </div>
  );
}
