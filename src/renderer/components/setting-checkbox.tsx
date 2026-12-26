import type { ReactNode } from "react";
import { Checkbox } from "@/components/ui/checkbox";

/** Props of `SettingCheckbox`. */
interface SettingCheckboxProps {
  label: ReactNode;
  isChecked: boolean;
  onChange: (isChecked: boolean) => void;
  isDisabled?: boolean;
}

/** A checkbox with its label, for one on/off setting. */
export function SettingCheckbox({
  label,
  isChecked,
  onChange,
  isDisabled = false,
}: SettingCheckboxProps) {
  return (
    <label className="flex cursor-pointer items-center gap-2 transition-opacity has-disabled:cursor-default has-disabled:opacity-50">
      <Checkbox
        checked={isChecked}
        disabled={isDisabled}
        onCheckedChange={(checkedState) => onChange(checkedState === true)}
        // Dimmed with its label, not twice
        className="disabled:opacity-100"
      />
      {label}
    </label>
  );
}
