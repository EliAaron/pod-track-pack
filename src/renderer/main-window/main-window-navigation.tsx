import { useRef } from "react";
import { Download, FolderDown, Headphones, Link, Podcast, Settings, Sparkles } from "lucide-react";
import { cn } from "cn";
import { MAIN_WINDOW_TITLE_BAR_HEIGHT_PIXELS } from "@shared/main-window/title-bar";
import appIconUrl from "../../../build/icon.svg";
import { WithTooltip } from "@/components/with-tooltip";
import { useElementSizeFromFirstPicture } from "@/hooks/use-element-size";
import {
  MAIN_WINDOW_SCREENS,
  type MainWindowScreen,
} from "@/main-window-state/main-window-screens";
import type { OptionIcon } from "@/settings/setting-options";

/** The icon on each screen's tab. */
const SCREEN_ICONS: Readonly<Record<MainWindowScreen, OptionIcon>> = {
  whatsNew: Sparkles,
  channels: Podcast,
  singleLink: Link,
  downloads: Download,
  mp3Library: Headphones,
  savedFiles: FolderDown,
  settings: Settings,
};

/**
 * The narrowest row (the window's width, in pixels) with room for the tabs' titles beside the window's
 * own buttons; in a narrower one the tabs show their icons alone.
 */
const NARROWEST_ROW_WITH_TITLES_PIXELS = 1050;

/**
 * The width of the window's own buttons, which Windows draws over the row's right end (read from the
 * title bar overlay's CSS variables; none outside such a window).
 */
const WINDOW_BUTTONS_WIDTH =
  "calc(100% - env(titlebar-area-x, 0px) - env(titlebar-area-width, 100%))";

/**
 * The row's columns: the tabs in the middle one, as wide as they are; at their right at least the room
 * the window's buttons take, and at their left the app's icon's, the rest shared evenly. So the tabs stand in
 * the middle of a wide window, and move left in a narrower one instead of under the buttons.
 */
const ROW_COLUMNS = `minmax(3.25rem, 1fr) auto minmax(${WINDOW_BUTTONS_WIDTH}, 1fr)`;

/** Props of `MainWindowNavigation`. */
interface MainWindowNavigationProps {
  activeScreen: MainWindowScreen;
  onScreenChange: (screen: MainWindowScreen) => void;
}

/**
 * The row of screen tabs at the top of the main window, each with its icon and its title (in a narrow
 * window the icon alone, the title as its tooltip). It is also the window's title bar: dragging it
 * (anywhere but on a tab) moves the window, a double click maximizes it, and the window's own buttons
 * are drawn over its right end. The app's icon stands at its left end, as in a Windows title bar.
 */
export function MainWindowNavigation({ activeScreen, onScreenChange }: MainWindowNavigationProps) {
  const rowRef = useRef<HTMLElement>(null);
  const { width: rowWidthPixels } = useElementSizeFromFirstPicture(rowRef);
  const showsTitles = rowWidthPixels >= NARROWEST_ROW_WITH_TITLES_PIXELS;

  return (
    // "box-content": the line under the row comes below the height of the window's buttons, not behind them
    <nav
      ref={rowRef}
      className="relative box-content grid shrink-0 items-center border-b border-white/10 [-webkit-app-region:drag]"
      style={{ height: MAIN_WINDOW_TITLE_BAR_HEIGHT_PIXELS, gridTemplateColumns: ROW_COLUMNS }}
    >
      <img src={appIconUrl} alt="" draggable={false} className="ml-3 size-7" />
      <div
        role="tablist"
        className="col-start-2 flex gap-1 rounded-full bg-white/5 p-1 [-webkit-app-region:no-drag]"
      >
        {MAIN_WINDOW_SCREENS.map(({ screen, label }) => (
          <ScreenTab
            key={screen}
            icon={SCREEN_ICONS[screen]}
            title={label}
            showsTitle={showsTitles}
            isActive={screen === activeScreen}
            onShow={() => onScreenChange(screen)}
          />
        ))}
      </div>
    </nav>
  );
}

/** Props of `ScreenTab`. */
interface ScreenTabProps {
  icon: OptionIcon;
  title: string;
  /** False shows the icon alone, the title as its tooltip. */
  showsTitle: boolean;
  isActive: boolean;
  onShow: () => void;
}

/** One screen's tab: its icon and title, lit while its screen shows. */
function ScreenTab({ icon, title, showsTitle, isActive, onShow }: ScreenTabProps) {
  const Icon = icon;
  return (
    // No tooltip (an undefined text) while the title itself shows
    <WithTooltip text={showsTitle ? undefined : title}>
      <button
        type="button"
        role="tab"
        aria-selected={isActive}
        aria-label={showsTitle ? undefined : title}
        onClick={onShow}
        className={cn(
          "flex items-center gap-1.5 rounded-full text-sm whitespace-nowrap transition-colors",
          showsTitle ? "px-4 py-1" : "px-3 py-1.5",
          isActive ? "bg-white/15 text-foreground" : "text-muted-foreground hover:text-foreground",
        )}
      >
        <Icon className="size-4" />
        {showsTitle && title}
      </button>
    </WithTooltip>
  );
}
