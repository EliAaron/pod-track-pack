import { cn } from "cn";
import { WithTooltip } from "@/components/with-tooltip";
import type { SettingOption } from "@/settings/setting-options";
import { SETTINGS_CATEGORY_OPTIONS, type SettingsCategory } from "./settings-categories";

/** Props of `SettingsCategoryList`. */
interface SettingsCategoryListProps {
  category: SettingsCategory;
  /** False shows the icons alone, each name as its tooltip (in a narrow window). */
  showsNames: boolean;
  onChange: (category: SettingsCategory) => void;
}

/**
 * The Settings screen's categories, one under the other like vertical tabs, each with its icon and name;
 * the shown one is lit.
 */
export function SettingsCategoryList({
  category,
  showsNames,
  onChange,
}: SettingsCategoryListProps) {
  return (
    <nav
      role="tablist"
      aria-orientation="vertical"
      aria-label="Settings categories"
      className="flex shrink-0 flex-col gap-1"
    >
      {SETTINGS_CATEGORY_OPTIONS.map((option) => (
        <CategoryTab
          key={option.value}
          option={option}
          showsName={showsNames}
          isActive={option.value === category}
          onShow={() => onChange(option.value)}
        />
      ))}
    </nav>
  );
}

/** Props of `CategoryTab`. */
interface CategoryTabProps {
  option: SettingOption<SettingsCategory>;
  showsName: boolean;
  isActive: boolean;
  onShow: () => void;
}

/** One category's tab: its icon and name, lit while its page shows. */
function CategoryTab({ option, showsName, isActive, onShow }: CategoryTabProps) {
  // React needs a capitalized name to draw a component held in a variable
  const Icon = option.icon;
  return (
    // No tooltip (an undefined text) while the name itself shows
    <WithTooltip text={showsName ? undefined : option.label}>
      <button
        type="button"
        role="tab"
        aria-selected={isActive}
        aria-label={showsName ? undefined : option.label}
        onClick={onShow}
        className={cn(
          "flex items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm whitespace-nowrap transition-colors duration-quick",
          isActive
            ? "bg-white/15 text-foreground"
            : "text-muted-foreground hover:bg-white/5 hover:text-foreground",
        )}
      >
        {Icon && <Icon className="size-4 shrink-0" />}
        {showsName && option.label}
      </button>
    </WithTooltip>
  );
}
