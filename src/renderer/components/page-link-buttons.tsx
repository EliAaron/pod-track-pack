import { useEffect, useState } from "react";
import { Check, ExternalLink, Link } from "lucide-react";
import { IconButton, type IconButtonSize } from "@/components/icon-button";
import { openLinkInBrowser } from "@/platform/browser";
import { copyText } from "@/platform/clipboard";

/** How long the copy button says that the link was copied. */
const COPIED_NOTE_MILLISECONDS = 1500;

/** Props of `PageLinkButtons`. */
interface PageLinkButtonsProps {
  /** The page's link; null where there is none: the buttons then keep their place, without being there. */
  url: string | null;
  /** Regular when not given. */
  size?: IconButtonSize;
}

/**
 * The two small buttons of a page's link (e.g. an episode's page): one opens it in the browser, one copies
 * it to the clipboard. Where there is no link they only keep their place, so what stands beside them lines
 * up from row to row.
 */
export function PageLinkButtons({ url, size }: PageLinkButtonsProps) {
  if (url === null) {
    return (
      <span aria-hidden className={size === "small" ? "h-6 w-12 shrink-0" : "h-8 w-16 shrink-0"} />
    );
  }
  return (
    <span className="flex shrink-0 items-center">
      <OpenLinkButton url={url} size={size} />
      <CopyLinkButton url={url} size={size} />
    </span>
  );
}

/** Props of the buttons of one link. */
interface LinkButtonProps {
  url: string;
  size: IconButtonSize | undefined;
}

/** Opens the link in the user's browser. */
function OpenLinkButton({ url, size }: LinkButtonProps) {
  const open = () => {
    openLinkInBrowser(url).catch((error: unknown) =>
      console.error("Could not open the link.", error),
    );
  };
  return (
    <IconButton label="Open in browser" size={size} onClick={open}>
      <ExternalLink />
    </IconButton>
  );
}

/** Copies the link to the clipboard, and says so for a moment. */
function CopyLinkButton({ url, size }: LinkButtonProps) {
  const [isCopied, setIsCopied] = useState(false);
  useEffect(() => {
    if (!isCopied) {
      return undefined;
    }
    const timer = setTimeout(() => setIsCopied(false), COPIED_NOTE_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const copy = () => {
    copyText(url)
      .then(() => setIsCopied(true))
      .catch((error: unknown) => console.error("Could not copy the link.", error));
  };
  return (
    <IconButton label={isCopied ? "Copied" : "Copy link"} size={size} onClick={copy}>
      {isCopied ? (
        <Check className="animate-in text-emerald-300 duration-quick fade-in" />
      ) : (
        <Link />
      )}
    </IconButton>
  );
}
