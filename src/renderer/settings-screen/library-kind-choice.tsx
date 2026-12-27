import { MP3_LIBRARY_KIND_IDS, type Mp3LibraryKindId } from "@shared/mp3-library/mp3-library-kinds";
import { SegmentedChoice } from "@/components/segmented-choice";
import { useGoogleAccountStatus } from "@/google-account/google-account-status";
import { MP3_LIBRARY_KIND_LOOKS } from "@/mp3-library/mp3-library-kind-looks";

/** Props of `LibraryKindChoice`. */
interface LibraryKindChoiceProps {
  kindId: Mp3LibraryKindId;
  onChange: (kindId: Mp3LibraryKindId) => void;
}

/** The kind of a new MP3 library, out of those the app offers; nothing where that is only one. */
export function LibraryKindChoice({ kindId, onChange }: LibraryKindChoiceProps) {
  const { isOffered: isGoogleDriveOffered } = useGoogleAccountStatus();
  const options = MP3_LIBRARY_KIND_IDS.filter(
    (offeredId) => offeredId !== "myGoogleDrive" || isGoogleDriveOffered,
  ).map((offeredId) => ({ value: offeredId, ...MP3_LIBRARY_KIND_LOOKS[offeredId] }));
  if (options.length === 1) {
    return null;
  }
  return (
    <div className="flex">
      <SegmentedChoice
        label="Kind of library"
        value={kindId}
        options={options}
        onChange={onChange}
      />
    </div>
  );
}
