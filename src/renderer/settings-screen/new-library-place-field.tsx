import type { ReactNode } from "react";
import { FolderOpen } from "lucide-react";
import type { FoundLibraryPlace } from "@shared/mp3-library/mp3-library-ipc";
import type { Mp3LibraryKindId } from "@shared/mp3-library/mp3-library-kinds";
import { isolateDirection } from "@shared/text/text-direction";
import { CutOffText } from "@/components/cut-off-text";
import { WithTooltip } from "@/components/with-tooltip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCount } from "@/format/formats";
import { useGoogleAccountStatus } from "@/google-account/google-account-status";
import { GoogleSignInButton } from "@/google-account/google-sign-in-button";
import type { ImmediateLinkLookup, LinkLookupState } from "@/hooks/use-link-lookup";

/** Props of `NewLibraryPlaceField`. */
interface NewLibraryPlaceFieldProps extends FolderFieldProps, SharedLinkFieldProps {
  kindId: Mp3LibraryKindId;
}

/**
 * Where a new MP3 library is, by its kind: its folder, the user's Google account, or the link it is shared
 * by. Every kind's field is as high as the others, so nothing below moves when another kind is chosen.
 */
export function NewLibraryPlaceField({
  kindId,
  folderPath,
  onChooseFolder,
  linkLookup,
  onLinkChange,
}: NewLibraryPlaceFieldProps) {
  switch (kindId) {
    case "folder":
      return <FolderField folderPath={folderPath} onChooseFolder={onChooseFolder} />;
    case "myGoogleDrive":
      return <GoogleAccountField />;
    case "sharedWithMe":
      return <SharedLinkField linkLookup={linkLookup} onLinkChange={onLinkChange} />;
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

/** Props of `SharedLinkField`. */
interface SharedLinkFieldProps {
  /** The link of a library that someone shares, and what it leads to. */
  linkLookup: ImmediateLinkLookup<FoundLibraryPlace>;
  onLinkChange: (link: string) => void;
}

/** The link that someone shares their library by, and what it leads to, found as soon as it is pasted. */
function SharedLinkField({ linkLookup: { link, state }, onLinkChange }: SharedLinkFieldProps) {
  return (
    <PlaceField label="Link" note={<LinkLookupNote state={state} />}>
      <Input
        aria-label="Link"
        value={link}
        placeholder="https://drive.google.com/drive/folders/…"
        onChange={(event) => onLinkChange(event.target.value)}
        className="h-8"
      />
    </PlaceField>
  );
}

/** What a link leads to, e.g. "Podcasts · 38 files" (whose they are on hover), or why it can't be told. */
function LinkLookupNote({ state }: { state: LinkLookupState<FoundLibraryPlace> }) {
  switch (state.step) {
    case "idle":
      return null;
    case "looking":
      return <span className="animate-pulse">Looking up link…</span>;
    case "found": {
      const { name, location, fileCount } = state.found;
      return (
        <WithTooltip text={location}>
          <span className="animate-in truncate text-emerald-300 duration-standard fade-in">
            {`${isolateDirection(name)} · ${formatCount(fileCount, "file")}`}
          </span>
        </WithTooltip>
      );
    }
    case "failed":
      return (
        <span role="alert" className="min-w-0 animate-in text-amber-300 duration-standard fade-in">
          <CutOffText text={state.reason} direction="ltr" />
        </span>
      );
  }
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
