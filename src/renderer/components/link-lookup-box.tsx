import { LoaderCircle, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { LinkLookup } from "@/hooks/use-link-lookup";

/** Props of `LinkLookupBox`. */
interface LinkLookupBoxProps {
  /** The link and its lookup (see `useLinkLookup`). */
  lookup: Pick<LinkLookup<unknown>, "link" | "setLink" | "state" | "canLookUp" | "lookUp">;
  /** Accessible name of the box, e.g. "The link of a source to add". */
  label: string;
  /** Shown while the box is empty: which links it takes. */
  placeholder: string;
}

/**
 * A box for a pasted link with its Find button (Enter works too), and under them a word while the link is
 * looked up, or why looking it up failed. What was found is shown by whoever uses the box.
 */
export function LinkLookupBox({ lookup, label, placeholder }: LinkLookupBoxProps) {
  const { link, setLink, state, canLookUp, lookUp } = lookup;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input
          aria-label={label}
          value={link}
          placeholder={placeholder}
          onChange={(event) => setLink(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && lookUp()}
        />
        <Button variant="secondary" disabled={!canLookUp} onClick={lookUp}>
          {state.step === "looking" ? <LoaderCircle className="animate-spin" /> : <Search />}
          Find
        </Button>
      </div>
      {state.step === "looking" && (
        <p className="animate-pulse text-xs text-muted-foreground">Looking the link up.</p>
      )}
      {state.step === "failed" && (
        <p role="alert" className="animate-in text-sm text-amber-300 duration-standard fade-in">
          {state.reason}
        </p>
      )}
    </div>
  );
}
