import { RefreshCw } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

/** Props of `CheckButton`. */
interface CheckButtonProps {
  /** The button's text, e.g. "Check now". */
  label: string;
  /** True while the sources are being asked: the icon turns and the button can't be pressed. */
  isChecking: boolean;
  /** Asks the sources; how it goes shows in the lists. */
  onCheck: () => Promise<void>;
}

/** A button that asks sources for their latest episodes, its icon turning while they are asked. */
export function CheckButton({ label, isChecking, onCheck }: CheckButtonProps) {
  const handleClick = () => {
    onCheck().catch((error: unknown) => console.error("Could not check the sources.", error));
  };
  return (
    <Button variant="secondary" size="sm" disabled={isChecking} onClick={handleClick}>
      <RefreshCw className={cn(isChecking && "animate-spin")} />
      {label}
    </Button>
  );
}
