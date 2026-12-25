import type { ReactNode } from "react";
import { Switch } from "@/components/ui/switch";
import { WithTooltip } from "@/components/with-tooltip";
import type { OptionIcon } from "@/settings/setting-options";
import { SettingLabelIcon } from "./setting-label-icon";

/** Props of `SettingSwitch`. */
interface SettingSwitchProps {
  /** Its name; where there is little room, an icon with an accessible name. */
  label: ReactNode;
  /** An icon before the label, for finding the setting at a glance. */
  labelIcon?: OptionIcon;
  /** A small picture between the switch and the label that changes with it (e.g. one that shows the state). */
  icon?: ReactNode;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
  /** The tooltip, which may change with the state (e.g. what a click does now). */
  tooltip?: string;
  isDisabled?: boolean;
}

/**
 * A switch with its label (and an optional icon between them), for something that turns on or off at
 * once, without an OK or Save. Clicking the label switches too.
 */
export function SettingSwitch({
  label,
  labelIcon,
  icon,
  isOn,
  onChange,
  tooltip,
  isDisabled = false,
}: SettingSwitchProps) {
  return (
    <WithTooltip text={tooltip}>
      <label className="flex cursor-pointer items-center gap-2 has-disabled:cursor-default has-disabled:opacity-50">
        <Switch checked={isOn} disabled={isDisabled} onCheckedChange={onChange} />
        {icon}
        {labelIcon && <SettingLabelIcon icon={labelIcon} />}
        {label}
      </label>
    </WithTooltip>
  );
}
