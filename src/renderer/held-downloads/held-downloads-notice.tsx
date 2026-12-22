import { Clock } from "lucide-react";
import type { Download } from "@shared/downloads/download";
import { Button } from "@/components/ui/button";
import { useDownloads } from "@/downloads/downloads-status";
import { formatCount, formatTimeOfDay } from "@/format/formats";
import { showMainWindowScreen } from "@/main-window-state/main-window-screens";
import { retryHeldDownloads } from "@/platform/downloads";
import { useShownSettingsCategory } from "@/settings-screen/settings-categories";

/**
 * A notice while downloads are held, their source having refused them for now (e.g. YouTube asking this
 * computer to sign in): how many and why, that they are tried again by themselves and when next, a
 * button to try them now, and one to the setting that can sign in to YouTube. Nothing while none is held.
 */
export function HeldDownloadsNotice() {
  const heldDownloads = useDownloads().filter((download) => download.state === "held");
  if (heldDownloads.length === 0) {
    return null;
  }
  return (
    <div
      role="status"
      className="flex shrink-0 animate-in items-center gap-3 rounded-lg border border-amber-300/20 bg-amber-300/5 px-3 py-2 text-sm duration-standard fade-in"
    >
      <Clock className="size-4 shrink-0 text-amber-200" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-foreground">
          {formatCount(heldDownloads.length, "download")} held
          {heldDownloads[0]?.failureReason && (
            <span className="text-muted-foreground">: {heldDownloads[0].failureReason}</span>
          )}
        </span>
        <span className="text-xs text-muted-foreground">{describeRetries(heldDownloads)}</span>
      </div>
      <Button variant="secondary" size="sm" onClick={tryHeldDownloadsNow}>
        Try again now
      </Button>
      <SignInSettingButton />
    </div>
  );
}

/**
 * Writes when the held downloads are tried again, e.g. "They are tried again by themselves every 30
 * minutes, next at 11:40, for a day."
 */
function describeRetries(heldDownloads: readonly Download[]): string {
  const retryTimes = heldDownloads.flatMap((download) => download.retryAtMilliseconds ?? []);
  const nextRetryText =
    retryTimes.length === 0 ? "" : `, next at ${formatTimeOfDay(Math.min(...retryTimes))}`;
  const subject =
    heldDownloads.length === 1
      ? "It is tried again by itself"
      : "They are tried again by themselves";
  return `${subject} every 30 minutes${nextRetryText}, for a day.`;
}

function tryHeldDownloadsNow(): void {
  retryHeldDownloads().catch((error: unknown) =>
    console.error("The held downloads could not be tried again.", error),
  );
}

/** Shows the Downloads settings, where the app can be let sign in to YouTube through Firefox. */
function SignInSettingButton() {
  const { showCategory } = useShownSettingsCategory();
  const showSetting = () => {
    showCategory("downloads");
    showMainWindowScreen("settings");
  };
  return (
    <Button variant="ghost" size="sm" onClick={showSetting}>
      Sign-in setting
    </Button>
  );
}
