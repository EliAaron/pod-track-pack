import { cn } from "cn";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createListButtonKeyHandler } from "@/components/list-button-keys";
import { WINDOW_EDGE_PADDING } from "@/components/window-edge-padding";
import { WithTooltip } from "@/components/with-tooltip";
import type { SettingOption } from "@/settings/setting-options";

/** A titled group of options inside the list, e.g. "Ambient loops". */
interface OptionGroup<TValue extends string | number> {
  title: string;
  options: readonly SettingOption<TValue>[];
}

/** Props of `OptionSelect`. */
interface OptionSelectProps<TValue extends string | number> {
  value: TValue;
  /** Options, either as one list or in titled groups. */
  options: readonly SettingOption<TValue>[] | readonly OptionGroup<TValue>[];
  onChange: (value: TValue) => void;
  /** Accessible name of the list, e.g. "Line style". */
  label: string;
  isDisabled?: boolean;
  size?: "sm" | "default";
  className?: string;
}

/**
 * A drop-down list of options. While its button has the keyboard focus (after a choice, or reached
 * with Tab), Up and Down step through the options at once, as a Windows list does (see
 * `createListButtonKeyHandler`).
 */
export function OptionSelect<TValue extends string | number>({
  value,
  options,
  onChange,
  label,
  isDisabled = false,
  size = "default",
  className,
}: OptionSelectProps<TValue>) {
  const groups = toOptionGroups(options);
  const allOptions = groups.flatMap((group) => group.options);
  const stepWithArrowKeys = createListButtonKeyHandler(
    allOptions.map((option) => option.value),
    value,
    onChange,
  );

  // The drop-down list works with text; map the chosen text back to the option's own value
  const selectOptionByText = (selectedText: string) => {
    const selectedOption = allOptions.find((option) => String(option.value) === selectedText);
    if (selectedOption) {
      onChange(selectedOption.value);
    }
  };

  return (
    <Select value={String(value)} onValueChange={selectOptionByText} disabled={isDisabled}>
      {/* The chosen option's description, if it has one, on hover */}
      <WithTooltip text={allOptions.find((option) => option.value === value)?.description}>
        <SelectTrigger
          aria-label={label}
          size={size}
          className={cn("w-40 shrink-0", className)}
          onKeyDown={stepWithArrowKeys}
        >
          <SelectValue />
        </SelectTrigger>
      </WithTooltip>
      {/*
        The list opens under its button (or over it, where room is short) and keeps clear of the
        window's edges: laid over the button, as the list library does by itself, a long list reached
        up under the window's own buttons.
      */}
      <SelectContent position="popper" collisionPadding={WINDOW_EDGE_PADDING}>
        {groups.map((group) => (
          <OptionGroupItems key={group.title} group={group} />
        ))}
      </SelectContent>
    </Select>
  );
}

/** A group of options as the open list shows it: its title, if it has one, then its options. */
function OptionGroupItems<TValue extends string | number>({
  group,
}: {
  group: OptionGroup<TValue>;
}) {
  return (
    <SelectGroup>
      {group.title !== "" && <SelectLabel>{group.title}</SelectLabel>}
      {group.options.map((option) => (
        <WithTooltip key={String(option.value)} text={option.description} side="right">
          {/* The list's button shows the chosen option as its item does: with its icon */}
          <SelectItem value={String(option.value)}>
            <OptionIconAndLabel option={option} />
          </SelectItem>
        </WithTooltip>
      ))}
    </SelectGroup>
  );
}

/**
 * An option as the list shows it: its icon, if it has one (a line icon at the text's size, or a small
 * picture at its own), then its label.
 */
function OptionIconAndLabel<TValue extends string | number>({
  option,
}: {
  option: SettingOption<TValue>;
}) {
  const Icon = option.icon;
  return (
    <>
      {Icon && <Icon />}
      {/* Where it is too long, its end is cut off, a Hebrew one's too */}
      <bdi className="min-w-0 truncate">{option.label}</bdi>
    </>
  );
}

/** Treats a plain option list as one untitled group, so both forms are drawn the same way. */
function toOptionGroups<TValue extends string | number>(
  options: readonly SettingOption<TValue>[] | readonly OptionGroup<TValue>[],
): readonly OptionGroup<TValue>[] {
  const isGrouped = options.some((entry) => "options" in entry);
  return isGrouped
    ? (options as readonly OptionGroup<TValue>[])
    : [{ title: "", options: options as readonly SettingOption<TValue>[] }];
}
