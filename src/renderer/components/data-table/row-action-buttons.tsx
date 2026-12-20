import type { ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";

/** Props of `RowConfirmButton`. */
interface RowConfirmButtonProps {
  label: string;
  /** Tooltip while waiting for the confirming click, e.g. "Click again to remove". */
  confirmationText: string;
  onConfirm: () => void;
  /** The icon, e.g. a trash can. */
  children: ReactNode;
}

/** A row action that can't be undone: done after a second click; turns red meanwhile, keeping its size. */
function RowConfirmButton({ label, confirmationText, onConfirm, children }: RowConfirmButtonProps) {
  return (
    <ConfirmButton
      label={label}
      confirmationText={confirmationText}
      onConfirm={onConfirm}
      isCompact
      className="size-6 px-0"
    >
      {children}
    </ConfirmButton>
  );
}

/** Props of `RowRemoveButton`. */
type RowRemoveButtonProps = Omit<RowConfirmButtonProps, "children">;

/** Removes the row's entry after a second click; turns red meanwhile, keeping its size. */
export function RowRemoveButton(props: RowRemoveButtonProps) {
  return (
    <RowConfirmButton {...props}>
      <Trash2 className="size-4" />
    </RowConfirmButton>
  );
}
