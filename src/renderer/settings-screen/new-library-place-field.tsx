import type { ReactNode } from "react";
import { FolderOpen } from "lucide-react";
import type { Mp3LibraryKindId } from "@shared/mp3-library/mp3-library-kinds";
import { CutOffText } from "@/components/cut-off-text";
import { Button } from "@/components/ui/button";
import { useGoogleAccountStatus } from "@/google-account/google-account-status";
import { GoogleSignInButton } from "@/google-account/google-sign-in-button";

/** Props of `NewLibraryPlaceField`. */
interface NewLibraryPlaceFieldProps extends FolderFieldProps {
  kindId: Mp3LibraryKindId;
}

/**
 * Where a new MP3 library will be, by its kind: its folder, or the user's Google account. Every kind's field
 * is as high as the others, so nothing below moves when another kind is chosen.
 */
export function NewLibraryPlaceField({
  kindId,
  folderPath,
  onChooseFolder,
}: NewLibraryPlaceFieldProps) {
  switch (kindId) {
    case "folder":
      return <FolderField folderPath={folderPath} onChooseFolder={onChooseFolder} />;
    case "myGoogleDrive":
      return <GoogleAccountField />;
  }
}

/** Props of `FolderField`. */
interface FolderFieldProps {
  /** The chosen folder; empty for none yet. */
  folderPath: string;
  onChooseFolder: () => void;
}

/** The new library's folder, after the button that chooses it in a Windows dialog. */
function FolderField({ folderPath, onChooseFolder }: FolderFieldProps) {
  return (
    <PlaceField label="Folder">
      <Button variant="outline" size="sm" onClick={onChooseFolder}>
        <FolderOpen />
        Choose…
      </Button>
      <span key={folderPath} className="min-w-0 flex-1 animate-in duration-standard fade-in">
        <CutOffText text={folderPath === "" ? "Not selected" : folderPath} direction="ltr" />
      </span>
    </PlaceField>
  );
}

/** The Google account the new library will be in; until the app is signed in to one, the button for that. */
function GoogleAccountField() {
  const { signInState, emailAddress } = useGoogleAccountStatus();
  return (
    <PlaceField label="Google account" note="The app can only access files it creates.">
      {signInState === "signedIn" ? (
        <span className="min-w-0 flex-1 animate-in duration-standard fade-in">
          <CutOffText text={emailAddress === "" ? "Signed in" : emailAddress} direction="ltr" />
        </span>
      ) : (
        <GoogleSignInButton />
      )}
    </PlaceField>
  );
}

/** Props of `PlaceField`. */
interface PlaceFieldProps {
  label: string;
  /** A few words at the right of the label. */
  note?: ReactNode;
  children: ReactNode;
}

/** The field's name above a row as high as its buttons. */
function PlaceField({ label, note, children }: PlaceFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="flex items-baseline justify-between gap-4 text-muted-foreground">
        <span className="shrink-0">{label}</span>
        {note && <span className="flex min-w-0 text-xs">{note}</span>}
      </span>
      <div className="flex min-h-8 items-center gap-3">{children}</div>
    </div>
  );
}
