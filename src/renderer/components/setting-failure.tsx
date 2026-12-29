/** Props of `SettingFailure`. */
interface SettingFailureProps {
  /** Why the setting couldn't be changed, in plain words; null shows nothing. */
  reason: string | null;
}

/** Why a setting couldn't be changed as asked, in a line under it. */
export function SettingFailure({ reason }: SettingFailureProps) {
  if (reason === null) {
    return null;
  }
  return (
    <p role="alert" className="animate-in text-xs text-destructive duration-standard fade-in">
      {reason}
    </p>
  );
}
