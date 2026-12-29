import { useState } from "react";
import { Check, Link, Share2 } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { FailureNote } from "@/components/failure-note";
import { Button } from "@/components/ui/button";
import { useGoogleAccountStatus } from "@/google-account/google-account-status";
import { usePlainRequest } from "@/hooks/use-plain-request";
import { useTextCopying } from "@/hooks/use-text-copying";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { shareMp3Library, stopSharingMp3Library } from "@/platform/mp3-library";

/**
 * Sharing the MP3 library with others by a link: a button that turns the link on, after a question, and copies
 * it; then the sign that the library is shared, with buttons that copy the link again and turn it off.
 */
export function LibrarySharing() {
  const libraryId = useMp3LibraryId();
  const sharedLink = useMp3LibraryStatus((status) => status.sharedLink);
  const [isAsking, setIsAsking] = useState(false);
  const { copy, isCopied } = useTextCopying();
  const { follow, isRunning, failureReason } = usePlainRequest("The sharing couldn't be changed.");
  return (
    <>
      <span
        key={sharedLink === null ? "own" : "shared"}
        className="flex animate-in items-center gap-2 duration-standard fade-in"
      >
        {sharedLink === null ? (
          <Button
            variant="outline"
            size="xs"
            disabled={isRunning}
            onClick={() => setIsAsking(true)}
          >
            <Share2 />
            {isRunning ? "Sharing…" : "Share"}
          </Button>
        ) : (
          <SharedByLink
            isCopied={isCopied}
            onCopy={() => copy(sharedLink)}
            onStop={() => follow(stopSharingMp3Library(libraryId))}
          />
        )}
      </span>
      {failureReason && <FailureNote reason={failureReason} />}
      <SharingQuestion
        isOpen={isAsking}
        onClose={() => setIsAsking(false)}
        onConfirm={() => follow(shareMp3Library(libraryId), copy)}
      />
    </>
  );
}

/** Props of `SharedByLink`. */
interface SharedByLinkProps {
  /** True for a moment after the link was copied. */
  isCopied: boolean;
  onCopy: () => void;
  onStop: () => void;
}

/** The sign that the library is shared, with what can be done about it. */
function SharedByLink({ isCopied, onCopy, onStop }: SharedByLinkProps) {
  return (
    <>
      <span className="text-emerald-300">Shared by link</span>
      {/* As wide with either text, so what is beside it stays where it is */}
      <Button variant="outline" size="xs" onClick={onCopy} className="min-w-22">
        {isCopied ? <Check className="text-emerald-300" /> : <Link />}
        {isCopied ? "Copied" : "Copy link"}
      </Button>
      <ConfirmButton
        label="Turn the link off"
        confirmationText="Click again to confirm"
        onConfirm={onStop}
        className="h-6 px-2"
      >
        Stop sharing
      </ConfirmButton>
    </>
  );
}

/** Props of `SharingQuestion`. */
interface SharingQuestionProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/** Asks before the link is turned on, with what whoever has it sees. */
function SharingQuestion(question: SharingQuestionProps) {
  const { emailAddress } = useGoogleAccountStatus();
  const account = emailAddress === "" ? "" : ` (${emailAddress})`;
  return (
    <ConfirmationDialog
      {...question}
      title="Share this library?"
      description={
        "Anyone with the link can see and download this library's files, including later ones, and " +
        `nothing else in your Google Drive. They also see your account's name and email address${account}.`
      }
      confirmLabel="Share and copy link"
    />
  );
}
