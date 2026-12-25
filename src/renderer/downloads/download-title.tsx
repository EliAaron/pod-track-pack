import type { DownloadForm } from "@shared/downloads/download";
import { CutOffText } from "@/components/cut-off-text";

/** Props of `DownloadTitle`. */
interface DownloadTitleProps {
  title: string;
  form: DownloadForm;
}

/** The title of a download, or of the file it saved: a linked file's is its name, which reads left to right. */
export function DownloadTitle({ title, form }: DownloadTitleProps) {
  return <CutOffText text={title} direction={form === "linkedFile" ? "ltr" : "auto"} />;
}
