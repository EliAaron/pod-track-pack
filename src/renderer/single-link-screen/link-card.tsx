import type { ReactNode } from "react";
import { PageLinkButtons } from "@/components/page-link-buttons";

/** Props of `LinkCard`. */
interface LinkCardProps {
  /** Its picture, or an icon in the place of one. */
  picture: ReactNode;
  title: string;
  /** "auto": in the title's own direction (Hebrew right to left). "ltr": as a file's name reads. */
  titleDirection: "auto" | "ltr";
  /** What is known of it, in a line. */
  facts: ReactNode;
  /** The link itself, which its buttons open and copy. */
  link: string;
  /** How it is saved. */
  children: ReactNode;
}

/** What a pasted link leads to: its picture, title, what is known of it, its link, then how to save it. */
export function LinkCard({ picture, title, titleDirection, facts, link, children }: LinkCardProps) {
  return (
    <div className="flex max-w-2xl animate-in flex-col gap-4 rounded-lg border border-white/10 bg-white/5 p-4 text-sm duration-standard fade-in">
      <div className="flex items-center gap-4">
        {picture}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span dir={titleDirection} className="font-medium wrap-anywhere">
            {title}
          </span>
          <span className="text-muted-foreground">{facts}</span>
        </div>
        <span className="self-start">
          <PageLinkButtons url={link} />
        </span>
      </div>
      {children}
    </div>
  );
}
