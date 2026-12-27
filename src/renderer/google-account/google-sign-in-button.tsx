import { LogIn } from "lucide-react";
import { cn } from "cn";
import { RequestButton } from "@/components/request-button";
import { Button } from "@/components/ui/button";
import { usePlainRequest } from "@/hooks/use-plain-request";
import { cancelGoogleSignIn, signInToGoogle } from "@/platform/google-account";
import { useGoogleAccountStatus } from "./google-account-status";

/** Props of `GoogleSignInButton`. */
interface GoogleSignInButtonProps {
  /** Where it stands in its column, e.g. "items-end". */
  className?: string;
}

/**
 * A button that has the user sign in on Google's page, which opens in the browser. While that is waited for,
 * a line in its place says so, with a button that gives it up. Why it didn't work shows under the button.
 */
export function GoogleSignInButton({ className }: GoogleSignInButtonProps) {
  const { isSigningIn } = useGoogleAccountStatus();
  const { follow, isRunning, failureReason } = usePlainRequest("Couldn't sign in to Google.");
  return (
    <div key={isSigningIn ? "waiting" : "button"} className="animate-in duration-standard fade-in">
      {isSigningIn ? (
        <WaitingForSignIn className={className} />
      ) : (
        <RequestButton
          icon={LogIn}
          label="Sign in"
          onClick={() => follow(signInToGoogle())}
          isRunning={isRunning}
          failureReason={failureReason}
          className={className}
        />
      )}
    </div>
  );
}

/** Says that the sign-in in the browser is waited for, as high as the button it stands in place of. */
function WaitingForSignIn({ className }: GoogleSignInButtonProps) {
  const cancel = () => {
    cancelGoogleSignIn().catch((error: unknown) =>
      console.error("Could not give up the sign-in.", error),
    );
  };
  return (
    <div className={cn("flex flex-col items-start", className)}>
      <span className="flex items-center gap-3">
        <span className="text-muted-foreground">Waiting for browser sign-in…</span>
        <Button variant="outline" size="sm" onClick={cancel}>
          Cancel
        </Button>
      </span>
    </div>
  );
}
