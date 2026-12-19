import { APP_NAME } from "@shared/app-info/app-name";
import { MAIN_WINDOW_TITLE_BAR_HEIGHT_PIXELS } from "@shared/main-window/title-bar";

/**
 * The main window's top row, which is also its title bar: dragging it moves the window. Windows draws
 * the window's own buttons over its right end, so nothing clickable may sit there.
 */
export function MainWindowTitleRow() {
  return (
    <header
      style={{ height: MAIN_WINDOW_TITLE_BAR_HEIGHT_PIXELS }}
      className="box-content flex shrink-0 items-center border-b border-white/10 px-4 text-sm font-medium [-webkit-app-region:drag]"
    >
      {APP_NAME}
    </header>
  );
}
