import { useState, type KeyboardEvent } from "react";
import { MP3_LIBRARY_NAME_MAX_LENGTH } from "@shared/mp3-library/library-name";
import { LabeledField } from "@/components/labeled-field";
import { Input } from "@/components/ui/input";
import { usePlainRequest } from "@/hooks/use-plain-request";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { renameMp3Library } from "@/platform/mp3-library";
import { SettingFailure } from "@/components/setting-failure";

/**
 * The MP3 library's name in a text box: a typed one is saved on Enter or when the box is left, and Escape
 * brings the saved one back. When it can't be the name, it stays in the box with the reason under it.
 */
export function Mp3LibraryNameSetting() {
  const { shownName, isRefused, failureReason, type, save, restore } = useNameChange();
  const handleKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      save();
    } else if (event.key === "Escape") {
      restore();
    }
  };
  return (
    <div className="flex flex-col gap-1">
      <LabeledField label="Name">
        <Input
          dir="auto"
          value={shownName}
          maxLength={MP3_LIBRARY_NAME_MAX_LENGTH}
          aria-invalid={isRefused}
          onChange={(event) => type(event.target.value)}
          onKeyDown={handleKey}
          onBlur={save}
        />
      </LabeledField>
      <SettingFailure reason={failureReason} />
    </div>
  );
}

/** The name in the box, and the ways it changes. */
interface NameChange {
  /** The typed name, or the saved one while nothing is typed. */
  shownName: string;
  /** True while the typed name couldn't be saved. */
  isRefused: boolean;
  failureReason: string | null;
  type: (name: string) => void;
  save: () => void;
  /** Drops the typed name for the saved one. */
  restore: () => void;
}

function useNameChange(): NameChange {
  const libraryId = useMp3LibraryId();
  const savedName = useMp3LibraryStatus((status) => status.name);
  const [typedName, setTypedName] = useState<string | null>(null);
  const { follow, failureReason, forgetFailure } = usePlainRequest("The name couldn't be saved.");

  const restore = () => {
    setTypedName(null);
    forgetFailure();
  };
  const save = () => {
    if (typedName === null || typedName.trim() === savedName) {
      restore();
    } else {
      follow(renameMp3Library(libraryId, typedName), restore);
    }
  };
  return {
    shownName: typedName ?? savedName,
    isRefused: failureReason !== null,
    failureReason,
    type: setTypedName,
    save,
    restore,
  };
}
