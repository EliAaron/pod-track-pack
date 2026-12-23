import { memo, type ComponentType, type ReactNode } from "react";
import { MOTION_MILLISECONDS } from "@shared/motion/motion";
import { ChannelsScreen } from "@/channels-screen/channels-screen";
import { ErrorBoundary } from "@/components/error-boundary";
import { KeptPanel } from "@/components/kept-panel";
import { PartUnavailableMessage } from "@/components/part-unavailable-message";
import { DownloadsScreen } from "@/downloads-screen/downloads-screen";
import {
  MAIN_WINDOW_SCREENS,
  showMainWindowScreen,
  useActiveMainWindowScreen,
  type MainWindowScreen,
} from "@/main-window-state/main-window-screens";
import { Mp3LibraryScreen } from "@/mp3-library-screen/mp3-library-screen";
import { SavedFilesScreen } from "@/saved-files-screen/saved-files-screen";
import { SettingsScreen } from "@/settings-screen/settings-screen";
import { SingleLinkScreen } from "@/single-link-screen/single-link-screen";
import { WhatsNewScreen } from "@/whats-new-screen/whats-new-screen";
import { MainWindowNavigation } from "./main-window-navigation";
import { StatusStrip } from "./status-strip";
import { useMountedScreens } from "./use-mounted-screens";

/**
 * The component that draws each screen. Memoized: a screen draws again when its own data changes, not
 * whenever the window around it does.
 */
const SCREEN_CONTENTS: Record<MainWindowScreen, ComponentType> = {
  whatsNew: memo(WhatsNewScreen),
  channels: memo(ChannelsScreen),
  singleLink: memo(SingleLinkScreen),
  downloads: memo(DownloadsScreen),
  mp3Library: memo(Mp3LibraryScreen),
  savedFiles: memo(SavedFilesScreen),
  settings: memo(SettingsScreen),
};

/**
 * Root component of the main window: the screen tabs at the top and the shown screen below. Once built,
 * screens stay built (hidden while another shows), so switching never interrupts anything.
 */
export function MainWindowApp() {
  return (
    // Only the fade-in's length is set: a `duration-*` class would also make the height (100% of the
    // window) follow every change of the window's size over that time
    <div
      className="flex h-screen animate-in flex-col bg-background text-foreground fade-in"
      style={{ animationDuration: `${MOTION_MILLISECONDS.standard}ms` }}
    >
      <MainWindowScreens />
    </div>
  );
}

/**
 * The screen tabs, the screens below them (built one by one, see `useMountedScreens`), and the strip of
 * the downloads and the MP3 library along the bottom.
 */
function MainWindowScreens() {
  const activeScreen = useActiveMainWindowScreen();
  const mountedScreens = useMountedScreens(activeScreen);

  return (
    <>
      <MainWindowNavigation activeScreen={activeScreen} onScreenChange={showMainWindowScreen} />
      <main className="relative min-h-0 flex-1">
        {MAIN_WINDOW_SCREENS.filter(({ screen }) => mountedScreens.has(screen)).map(
          ({ screen, label }) => {
            const ScreenContent = SCREEN_CONTENTS[screen];
            return (
              <ScreenContainer key={screen} screenName={label} isChosen={activeScreen === screen}>
                <ScreenContent />
              </ScreenContainer>
            );
          },
        )}
      </main>
      <StatusStrip />
    </>
  );
}

interface ScreenContainerProps {
  /** The screen's name, as on its tab (for the error log and note). */
  screenName: string;
  /** Whether this is the chosen screen. */
  isChosen: boolean;
  children: ReactNode;
}

/**
 * Shows the chosen screen (fading in) and hides the others without unmounting them (see `KeptPanel`). A
 * screen that fails shows a note instead, while the tabs and the other screens keep working; showing it
 * again tries again.
 */
function ScreenContainer({ screenName, isChosen, children }: ScreenContainerProps) {
  return (
    <KeptPanel isShown={isChosen} className="scheme-dark">
      <ErrorBoundary
        partName={`The ${screenName} screen`}
        fallback={<PartUnavailableMessage partLabel={`The ${screenName} screen`} />}
        resetKey={String(isChosen)}
      >
        {children}
      </ErrorBoundary>
    </KeptPanel>
  );
}
