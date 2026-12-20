import { Checkbox } from "@/components/ui/checkbox";

/** Props of `SettingCheckbox`. */
interface SettingCheckboxProps {
  label: string;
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
    <label className="flex cursor-pointer items-center gap-2 has-disabled:cursor-default has-disabled:opacity-50">
      <Checkbox
        checked={isChecked}
        disabled={isDisabled}
        onCheckedChange={(checkedState) => onChange(checkedState === true)}
      />
      {label}
    </label>
  );
}
