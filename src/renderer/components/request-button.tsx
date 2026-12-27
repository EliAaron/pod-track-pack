import { cn } from "cn";
import { Button } from "@/components/ui/button";
import type { OptionIcon } from "@/settings/setting-options";

/** Props of `RequestButton`. */
interface RequestButtonProps {
  icon: OptionIcon;
  /** The button's text, e.g. "Choose folder…". */
  label: string;
  onClick: () => void;
  /** True while what it asked for is under way: it can't be pressed then. */
  isRunning: boolean;
  /** Why that didn't work the last time, in plain words, shown under the button; null when it did. */
  failureReason: string | null;
  /** Where the button and the reason stand in their column, e.g. "items-end". */
  className?: string;
}

/** A button that asks for something that may fail for a plain reason, which then shows under it. */
export function RequestButton({
  icon,
  label,
  onClick,
  isRunning,
  failureReason,
  className,
}: RequestButtonProps) {
  const Icon = icon;
  return (
    <div className={cn("flex flex-col items-start gap-1.5", className)}>
      <Button variant="outline" size="sm" disabled={isRunning} onClick={onClick}>
        <Icon />
        {label}
      </Button>
      {failureReason && (
        <p
          role="alert"
          className="max-w-xs animate-in text-xs text-destructive duration-standard fade-in"
        >
          {failureReason}
        </p>
      )}
    </div>
  );
}
