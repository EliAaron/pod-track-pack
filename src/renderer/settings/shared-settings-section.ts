import type { SettingsSection } from "@shared/settings/settings-section";
import type { Unsubscribe } from "@shared/ipc/subscription";
import { debounce } from "@shared/timing/debounce";
import {
  loadSettingsSection,
  preloadSettingsSections,
  readPreloadedSettingsSection,
  saveSettingsSection,
  subscribeToSettingsSection,
} from "@/platform/settings";

/** Wait after the last change before saving, so a burst of changes (e.g. dragging a slider) saves once. */
const SAVE_DELAY_MILLISECONDS = 400;

/** A section's values and whether the stored values have loaded. Replaced, never modified, on every change. */
interface SettingsSectionSnapshot<TValues extends object> {
  values: TValues;
  hasLoaded: boolean;
}

/**
 * One settings section, shared by every component in this window: loaded once, saved shortly after each
 * change, and kept up to date with changes saved by other windows.
 */
class SharedSettingsSection<TValues extends object> {
  private readonly section: SettingsSection<TValues>;
  private snapshot: SettingsSectionSnapshot<TValues>;
  private hasLocalChanges = false;
  /** The latest change while its save waits (see `SAVE_DELAY_MILLISECONDS`). */
  private unsavedValues: TValues | undefined;
  private readonly listeners = new Set<() => void>();
  private readonly saveSoon = debounce(() => this.saveNow(), SAVE_DELAY_MILLISECONDS);

  constructor(section: SettingsSection<TValues>) {
    this.section = section;
    // Settings preloaded before the window's first drawing are used at once; otherwise they load now
    const preloadedValues = readPreloadedSettingsSection(section);
    if (preloadedValues) {
      this.snapshot = { values: preloadedValues, hasLoaded: true };
    } else {
      this.snapshot = { values: section.defaults, hasLoaded: false };
      this.loadStoredValues();
    }
    subscribeToSettingsSection(section, (values) =>
      this.replaceSnapshot({ values, hasLoaded: true }),
    );
  }

  /** Returns the current snapshot: the same object until something changes. */
  readonly getSnapshot = (): SettingsSectionSnapshot<TValues> => this.snapshot;

  /** Takes the preloaded stored values, if this section was created before they arrived. */
  adoptPreloadedValues(): void {
    const preloadedValues = readPreloadedSettingsSection(this.section);
    if (preloadedValues && !this.snapshot.hasLoaded) {
      this.replaceSnapshot({
        values: this.hasLocalChanges ? this.snapshot.values : preloadedValues,
        hasLoaded: true,
      });
    }
  }

  /** Calls the listener after every change. */
  readonly subscribe = (listener: () => void): Unsubscribe => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Changes the values based on the current ones; the new values are saved shortly after. */
  readonly updateValues = (calculateNewValues: (currentValues: TValues) => TValues): void => {
    const values = calculateNewValues(this.snapshot.values);
    this.hasLocalChanges = true;
    // Kept before the listeners hear of the change: one that acts on it at once saves it first (`saveNow`)
    this.unsavedValues = values;
    this.replaceSnapshot({ values, hasLoaded: this.snapshot.hasLoaded });
    this.saveSoon();
  };

  /** Saves the latest change right away (e.g. as the page goes), if its save is still waiting. */
  saveNow(): void {
    const values = this.unsavedValues;
    if (values !== undefined) {
      this.unsavedValues = undefined;
      this.save(values);
    }
  }

  private loadStoredValues(): void {
    loadSettingsSection(this.section)
      .then((storedValues) =>
        // A change made while loading wins over the older stored values
        this.replaceSnapshot({
          values: this.hasLocalChanges ? this.snapshot.values : storedValues,
          hasLoaded: true,
        }),
      )
      .catch((error: unknown) =>
        console.error(`Could not load settings "${this.section.name}".`, error),
      );
  }

  private save(values: TValues): void {
    saveSettingsSection(this.section, values).catch((error: unknown) =>
      console.error(`Could not save settings "${this.section.name}".`, error),
    );
  }

  private replaceSnapshot(snapshot: SettingsSectionSnapshot<TValues>): void {
    this.snapshot = snapshot;
    for (const listener of this.listeners) {
      listener();
    }
  }
}

const sharedSectionsByName = new Map<string, SharedSettingsSection<object>>();

/**
 * Loads every stored settings section at once, before the window's first drawing, so it shows the saved
 * settings instead of defaults. Sections created earlier (while the page's code was loading) take the
 * loaded values too.
 */
export async function preloadAllSettingsSections(): Promise<void> {
  await preloadSettingsSections();
  for (const section of sharedSectionsByName.values()) {
    section.adoptPreloadedValues();
  }
}

/**
 * Saves every section's latest change whose save is still waiting, right away: called as the page goes
 * (e.g. quitting from the tray just after a change), which would otherwise lose it.
 */
export function saveUnsavedSettingsNow(): void {
  for (const section of sharedSectionsByName.values()) {
    section.saveNow();
  }
}

/** Returns this window's shared copy of a settings section, creating (and loading) it on first use. */
export function getSharedSettingsSection<TValues extends object>(
  section: SettingsSection<TValues>,
): SharedSettingsSection<TValues> {
  const existingSection = sharedSectionsByName.get(section.name);
  if (existingSection) {
    // Cast: a section name always belongs to the same section definition, so the values match
    return existingSection as unknown as SharedSettingsSection<TValues>;
  }
  const createdSection = new SharedSettingsSection(section);
  sharedSectionsByName.set(
    section.name,
    createdSection as unknown as SharedSettingsSection<object>,
  );
  return createdSection;
}
