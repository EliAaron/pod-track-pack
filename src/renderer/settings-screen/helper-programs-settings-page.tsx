import type { HelperProgramStatus } from "@shared/helper-programs/helper-programs";
import { ProgressBar } from "@/components/progress-bar";
import { SettingNote } from "@/components/setting-note";
import { Button } from "@/components/ui/button";
import { useHelperProgramsStatus } from "@/helper-programs/helper-programs-status";
import { fetchHelperProgram } from "@/platform/helper-programs";
import { SettingsGroup, SettingsPage } from "./settings-page";

/**
 * The Helper programs page: the programs the app fetches and runs, each with what it is for and its
 * version, or how fetching it stands.
 */
export function HelperProgramsSettingsPage() {
  const programs = useHelperProgramsStatus();
  return (
    <SettingsPage category="helperPrograms">
      <SettingsGroup title="Programs the app runs">
        {programs.map((program) => (
          <HelperProgramRow key={program.id} program={program} />
        ))}
        <SettingNote>
          The app fetches these by itself when it first needs them, and keeps them up to date.
        </SettingNote>
      </SettingsGroup>
    </SettingsPage>
  );
}

/** Props of the row and its parts. */
interface HelperProgramRowProps {
  program: HelperProgramStatus;
}

/** One helper program: its name and purpose at the left, how it stands at the right. */
function HelperProgramRow({ program }: HelperProgramRowProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 flex-col">
        <span>{program.name}</span>
        <span className="text-xs text-muted-foreground">{program.purpose}</span>
        {program.state === "failed" && program.failureReason && (
          <span
            role="alert"
            className="animate-in text-xs text-amber-300 duration-standard fade-in"
          >
            {program.failureReason}
          </span>
        )}
      </div>
      <HelperProgramState program={program} />
    </div>
  );
}

/** How a helper program stands: its version, how far fetching is, or a button to fetch it now. */
function HelperProgramState({ program }: HelperProgramRowProps) {
  if (program.state === "fetching") {
    return (
      <span className="flex shrink-0 animate-in items-center gap-2 text-xs text-sky-200 duration-standard fade-in">
        Fetching
        <ProgressBar
          fraction={program.fetchedFraction}
          label={`Fetching ${program.name}`}
          className="w-20"
        />
      </span>
    );
  }
  if (program.state === "ready") {
    return (
      <span className="shrink-0 animate-in text-xs whitespace-nowrap text-muted-foreground duration-standard fade-in">
        {program.version === null ? "Ready" : `Version ${program.version}`}
      </span>
    );
  }
  const fetchNow = () => {
    fetchHelperProgram(program.id).catch((error: unknown) =>
      console.error(`Could not fetch ${program.name}.`, error),
    );
  };
  return (
    <Button variant="secondary" size="xs" className="shrink-0" onClick={fetchNow}>
      {program.state === "failed" ? "Try again" : "Fetch now"}
    </Button>
  );
}
