import { APP_NAME } from "@shared/app-info/app-name";

/** Shown in place of a whole window's page that failed (the last guard; see `ErrorBoundary`). */
export function WindowErrorMessage() {
  return (
    <div className="flex h-screen items-center justify-center bg-neutral-950 p-6 text-center text-sm text-muted-foreground">
      This window ran into a problem and can&apos;t be shown. Restarting {APP_NAME} usually helps.
    </div>
  );
}
