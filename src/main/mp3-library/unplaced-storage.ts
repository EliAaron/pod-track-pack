import type { Mp3LibraryPlace } from "@shared/mp3-library/mp3-library-kinds";
import { PlainFailure } from "../failures/plain-failure";
import type { LibraryStorage, StorageLook } from "./library-kind";

/** The storage of a library that has no place yet: there is nothing in it, and nothing goes into it. */
export class UnplacedStorage implements LibraryStorage {
  /** @param standing How the library stands without a place, with what the user can do to give it one. */
  constructor(private readonly standing: Mp3LibraryPlace) {}

  look(): Promise<StorageLook> {
    return Promise.resolve({ ...this.standing, isKnown: true, space: null });
  }

  isConnected(): Promise<boolean> {
    return Promise.resolve(false);
  }

  readSpace(): Promise<null> {
    return Promise.resolve(null);
  }

  listFiles(): Promise<never> {
    return this.refuse();
  }

  openFile(): Promise<null> {
    return Promise.resolve(null);
  }

  putFile(): Promise<never> {
    return this.refuse();
  }

  deleteFiles(): Promise<never> {
    return this.refuse();
  }

  private refuse(): Promise<never> {
    return Promise.reject(new PlainFailure("MP3 library not connected."));
  }
}
