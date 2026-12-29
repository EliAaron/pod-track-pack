import { useState } from "react";
import { Plus } from "lucide-react";
import { IconButton } from "@/components/icon-button";
import { useMp3Libraries, useOfferedMp3LibraryKindIds } from "@/mp3-library/mp3-library-status";
import { AddMp3LibraryDialog } from "@/mp3-library-setup/add-mp3-library-dialog";

/**
 * The button that adds an MP3 library, in a dialog. Where a folder is the only kind of library, it shows
 * once the first library has its folder, so nobody starts with two unfinished ones.
 */
export function AddLibraryButton() {
  const [isAdding, setIsAdding] = useState(false);
  const libraries = useMp3Libraries();
  const hasOtherKinds = useOfferedMp3LibraryKindIds().length > 1;
  const hasPlacedLibrary = libraries.some((library) => library.presence !== "notChosen");
  if (!hasPlacedLibrary && !hasOtherKinds) {
    return null;
  }
  return (
    <>
      <IconButton label="Add library" size="small" onClick={() => setIsAdding(true)}>
        <Plus />
      </IconButton>
      <AddMp3LibraryDialog isOpen={isAdding} onClose={() => setIsAdding(false)} />
    </>
  );
}
