import { useEffect, useState } from "react";
import { getAppVersion } from "@/platform/app-info";

/** Returns the app version, or undefined until it has been loaded. */
export function useAppVersion(): string | undefined {
  const [appVersion, setAppVersion] = useState<string>();

  // Asked once, when the component first shows
  useEffect(() => {
    getAppVersion()
      .then(setAppVersion)
      .catch((error: unknown) => console.error("Could not load the app version.", error));
  }, []);

  return appVersion;
}
