import type { DownloadRequest } from "./download-request";
import type { DownloadTask } from "./download-task";
import {
  createLinkedFileDownloadTask,
  type LinkedFileDownloadDependencies,
} from "./linked-file-download-task";
import {
  createOriginalAudioDownloadTask,
  type OriginalAudioDownloadDependencies,
} from "./original-audio-download-task";
import { createSoundDownloadTask, type SoundDownloadDependencies } from "./sound-download-task";
import { createVideoDownloadTask, type VideoDownloadDependencies } from "./video-download-task";

/** What the tasks of every kind of download work with. */
export type DownloadTaskDependencies = SoundDownloadDependencies &
  OriginalAudioDownloadDependencies &
  VideoDownloadDependencies &
  LinkedFileDownloadDependencies;

/** Creates the task that does what a request asks for, whatever its kind. */
export function createDownloadTask(
  request: DownloadRequest,
  dependencies: DownloadTaskDependencies,
): DownloadTask {
  switch (request.kind) {
    case "sound":
      return createSoundDownloadTask(request.sound, dependencies);
    case "originalAudio":
      return createOriginalAudioDownloadTask(request.originalAudio, dependencies);
    case "video":
      return createVideoDownloadTask(request.video, dependencies);
    case "linkedFile":
      return createLinkedFileDownloadTask(request.linkedFile, dependencies);
  }
}
