import { TriangleAlert } from "lucide-react";
import { cn } from "cn";
import type { OptionIcon, SettingOption } from "@/settings/setting-options";
import { OptionSelect } from "./option-select";
import { SettingLabelIcon } from "./setting-label-icon";
import { WithTooltip } from "./with-tooltip";

/** Props of `SettingSelect`. */
interface SettingSelectProps<TValue extends string | number> {
  label: string;
  /** An icon before the label, for finding the setting at a glance. */
  labelIcon?: OptionIcon;
  value: TValue;
  options: readonly SettingOption<TValue>[];
  onChange: (value: TValue) => void;
  isDisabled?: boolean;
  /**
   * What is wrong with the choice as things are (e.g. it shows only with another setting that is off):
   * a small warning sign after the label then says so on hover. Nothing shows while it is left out.
   */
  warning?: string;
  /** For a small panel: a smaller button, no wider than its choice needs, so it stays beside its label. */
  isCompact?: boolean;
}

/**
 * A labeled drop-down list for one setting (its options with their icons, where they have them). Its
 * button is as wide as the chosen option needs, and never narrower than the usual one, so no option's
 * text is cut off. In a narrow column the list moves under its label (still right-aligned) instead of
 * reaching past the column. A warning, if it has one, shows as a small sign after the label.
 */
export function SettingSelect<TValue extends string | number>({
  label,
  labelIcon,
  value,
  options,
  onChange,
  isDisabled = false,
  warning,
  isCompact = false,
}: SettingSelectProps<TValue>) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <span className="flex items-center gap-2 whitespace-nowrap text-muted-foreground">
        {labelIcon && <SettingLabelIcon icon={labelIcon} />}
        {label}
        {warning && (
          <WithTooltip text={warning}>
            <span role="img" aria-label={warning} className="animate-in duration-standard fade-in">
              <TriangleAlert className="size-4 shrink-0 text-amber-300" />
            </span>
          </WithTooltip>
        )}
      </span>
      <OptionSelect
        label={label}
        value={value}
        options={options}
        onChange={onChange}
        isDisabled={isDisabled}
        size={isCompact ? "sm" : "default"}
        className={cn("ml-auto w-auto max-w-full", isCompact ? "min-w-28" : "min-w-40")}
      />
    </div>
  );
}
