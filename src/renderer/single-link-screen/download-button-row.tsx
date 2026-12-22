import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatSize } from "@/format/formats";

/** Props of `DownloadButtonRow`. */
interface DownloadButtonRowProps {
  label: string;
  isDisabled: boolean;
  /** Shown beside the button; null for none. */
  estimatedSizeBytes: number | null;
  onClick: () => void;
}

/** A Single link panel's download button, with the size its file is expected to have beside it. */
export function DownloadButtonRow({
  label,
  isDisabled,
  estimatedSizeBytes,
  onClick,
}: DownloadButtonRowProps) {
  return (
    <div className="flex items-center gap-3">
      <Button disabled={isDisabled} onClick={onClick}>
        <Download />
        {label}
      </Button>
      {estimatedSizeBytes !== null && (
        <span className="animate-in text-sm text-muted-foreground duration-standard fade-in">
          about {formatSize(estimatedSizeBytes)}
        </span>
      )}
    </div>
  );
}
