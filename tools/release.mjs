// Publishes a new version of PodTrackPack: builds the app first (a missing package or a type error stops
// it before anything changes), raises the version in package.json and commits it ("Release x.y.z"), tags
// the commit (vx.y.z) and pushes both, makes the tag's GitHub release as a draft, uploads the installer
// into it, and only then publishes it, in the repository named in electron-builder.yml, where the
// installed apps find it. The tag comes first: GitHub publishes a release only for a tag it already has.
// A draft until its files are all there, so the installed apps never find a release without them (they
// read its latest.yml).
// Usage: npm run release -- [patch | minor | major | <version>] [--notes "<text>"]
//   patch (the default) raises 0.1.0 to 0.1.1, minor to 0.2.0, major to 1.0.0; a version, e.g. 0.1.0,
//   is used as it is (also the current one, for the first release, or to try a failed release again:
//   it goes on from where it stopped). Without --notes, the notes are asked for (several lines, ending
//   with an empty line).
// Needs GH_TOKEN: a GitHub access token that may write the repository's contents (a fine-grained token
// with Contents: Read and write on this repository). Needs the google-registration folder too, which the
// app is built with (docs/guides/google-drive-registration.md).
import { spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { readRegistrationFiles } from "./google-registration.mts";

/** The repository the releases go to, as in electron-builder.yml (`publish`). */
const RELEASES_REPOSITORY = "EliAaron/pod-track-pack";

/** The GitHub API's address for the repository's releases, and the headers its requests need. */
const RELEASES_ADDRESS = `https://api.github.com/repos/${RELEASES_REPOSITORY}/releases`;
const GITHUB_HEADERS = {
  Authorization: `Bearer ${process.env.GH_TOKEN}`,
  Accept: "application/vnd.github+json",
};

/** npm and the uploads trust this computer's network filter only with this (see CLAUDE.md). */
const NETWORK_ENVIRONMENT = { ...process.env, NODE_OPTIONS: "--use-system-ca" };

const projectPath = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const packageFilePath = join(projectPath, "package.json");
/** A release's notes for latest.yml, where electron-builder looks for them in the build resources. */
const notesFilePath = join(projectPath, "build", "release-notes.md");

const options = readOptions(process.argv.slice(2));
checkReadyToRelease();
buildApp();
const currentVersion = readVersion();
const newVersion = findNewVersion(currentVersion, options.versionChange);
const notes = options.notes ?? (await askForNotes(newVersion));
const tag = `v${newVersion}`;
await stopIfAlreadyReleased(tag, newVersion);
try {
  commitVersion(currentVersion, newVersion);
  tagAndPush(tag);
  const releaseId = await findOrCreateDraftRelease(tag, newVersion, notes);
  packageAndUpload(notes);
  await publishRelease(releaseId);
} catch (error) {
  stop(`${error.message}
Nothing was published (an unfinished release stays a draft). Fix the problem, then run "npm run release -- ${newVersion}" again: it goes on from
where it stopped (the version commit and the tag ${tag} are kept).`);
}
console.log(`
PodTrackPack ${newVersion} is released (commit "Release ${newVersion}", tag ${tag}, both pushed): the
installed apps find it the next time they look.`);

/** Reads the version change and the notes; stops with the usage if they don't make sense. */
function readOptions(argumentsGiven) {
  const options = { versionChange: "patch", notes: undefined };
  for (let index = 0; index < argumentsGiven.length; index++) {
    const argument = argumentsGiven[index];
    if (argument === "--notes") {
      options.notes = argumentsGiven[++index];
    } else if (/^(patch|minor|major|\d+\.\d+\.\d+)$/.test(argument)) {
      options.versionChange = argument;
    } else {
      stop(
        `Unknown option ${argument}.\nUsage: npm run release -- [patch | minor | major | <version>] [--notes "<text>"]`,
      );
    }
  }
  return options;
}

/**
 * Stops unless the access token is set, the app's registration with Google is there, and every change is
 * committed (a release is a commit's build).
 */
function checkReadyToRelease() {
  if (!process.env.GH_TOKEN) {
    stop(
      "GH_TOKEN isn't set: a GitHub access token that may write this repository's contents (it publishes the release).",
    );
  }
  checkGoogleRegistration();
  const status = run("git", ["status", "--porcelain"], { captures: true });
  if (status.trim()) {
    stop(
      `Commit (or put aside) these changes first, so the release is exactly a commit:\n${status}`,
    );
  }
}

/** Stops if the app would be built without its registration with Google: it couldn't use Google Drive then. */
function checkGoogleRegistration() {
  let registration;
  try {
    registration = readRegistrationFiles(projectPath);
  } catch (error) {
    stop(error.message);
  }
  if (registration === null) {
    stop(
      "The google-registration folder is missing: without it the app can't use Google Drive (docs/guides/google-drive-registration.md, steps 7 and 8).",
    );
  }
}

/** Builds the app (type-check and compile) before anything changes; stops if it fails. */
function buildApp() {
  try {
    run("npm", ["run", "build"]);
  } catch (error) {
    stop(`${error.message}
Nothing changed. A missing package? Run "npm install" (e.g. after a merge), then release again.`);
  }
}

function readVersion() {
  return JSON.parse(readFileSync(packageFilePath, "utf8")).version;
}

/** The version after the change: the next patch, minor, or major version, or the one given. */
function findNewVersion(version, change) {
  if (/^\d+\.\d+\.\d+$/.test(change)) {
    return change;
  }
  const [major, minor, patch] = version.split(".").map(Number);
  if (change === "major") {
    return `${major + 1}.0.0`;
  }
  return change === "minor" ? `${major}.${minor + 1}.0` : `${major}.${minor}.${patch + 1}`;
}

/**
 * Writes the new version into package.json and package-lock.json (which repeats it; npm does both) and
 * commits them, unless the version stays as it is.
 */
function commitVersion(currentVersion, newVersion) {
  if (newVersion === currentVersion) {
    return;
  }
  run("npm", ["version", newVersion, "--no-git-tag-version"]);
  run("git", ["add", "package.json", "package-lock.json"]);
  run("git", ["commit", "-m", `"Release ${newVersion}"`]);
}

/** Tags the current commit (unless the tag is there already) and pushes the branch and the tag. */
function tagAndPush(tag) {
  const isTagged =
    spawnSync("git", ["rev-parse", "--quiet", "--verify", `refs/tags/${tag}`], {
      cwd: projectPath,
    }).status === 0;
  if (!isTagged) {
    run("git", ["tag", tag]);
  }
  run("git", ["push", "origin", "HEAD"]);
  run("git", ["push", "origin", tag]);
}

/**
 * Asks for the release's notes in the terminal, one change a line, until an empty line. Several lines
 * pasted at once are all taken, each shown as a bullet of its own, and a bullet pasted along with a line
 * isn't doubled.
 */
async function askForNotes(version) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  console.log(
    `What's new in PodTrackPack ${version}? One change a line (each becomes a bullet); an empty line ends.`,
  );
  const lines = [];
  terminal.setPrompt("- ");
  terminal.prompt();
  // An event for each line, answered at once: so the next line of a paste is shown after its own bullet
  terminal.on("line", (typedLine) => {
    const line = typedLine.trim().replace(/^[-*\u2022]\s*/, "");
    if (!line) {
      terminal.close();
      return;
    }
    lines.push(`- ${line}`);
    terminal.prompt();
  });
  await once(terminal, "close");
  return lines.join("\n");
}

/**
 * The tag's GitHub release: a draft made now, with its notes, or the one a release tried before left
 * (GitHub lists drafts only in the list of all releases). Made here rather than by electron-builder,
 * whose uploads each make one at once when none is there, leaving two releases with the files split
 * between them; it uploads into this one (a draft takes uploads at any age).
 */
async function findOrCreateDraftRelease(tag, version, notes) {
  const releases = await askGitHub(RELEASES_ADDRESS);
  const existing = releases.find((release) => release.tag_name === tag);
  if (existing) {
    return existing.id;
  }
  const created = await askGitHub(RELEASES_ADDRESS, "POST", {
    tag_name: tag,
    name: version,
    body: notes,
    draft: true,
  });
  return created.id;
}

/**
 * Stops before anything changes if this version is published already: electron-builder uploads nothing
 * into a published release, so the run would end with nothing new released.
 */
async function stopIfAlreadyReleased(tag, version) {
  const releases = await askGitHub(RELEASES_ADDRESS);
  if (releases.some((release) => release.tag_name === tag && !release.draft)) {
    stop(`PodTrackPack ${version} is released already. Nothing changed.`);
  }
}

/** Publishes the release once its files are all there: the installed apps then find it. */
async function publishRelease(releaseId) {
  await askGitHub(`${RELEASES_ADDRESS}/${releaseId}`, "PATCH", { draft: false });
}

/** Sends a request to GitHub's API; returns its answer, or throws with GitHub's reason. */
async function askGitHub(address, method = "GET", body = undefined) {
  const response = await fetch(address, {
    method,
    headers: GITHUB_HEADERS,
    body: body && JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(
      `GitHub refused ${method} ${address}: ${response.status} ${await response.text()}`,
    );
  }
  return response.json();
}

/**
 * Makes the installer from the built app and uploads into the release the installer, its block map (so
 * updates download only what changed), and latest.yml (what the installed apps read, its notes
 * included: electron-builder takes them from the build resources' release-notes.md).
 */
function packageAndUpload(notes) {
  mkdirSync(dirname(notesFilePath), { recursive: true });
  writeFileSync(notesFilePath, notes);
  try {
    run("npx", ["electron-builder", "--win", "nsis", "--publish", "always"]);
  } finally {
    rmSync(notesFilePath, { force: true });
  }
}

/** Runs a command in the project folder; throws if it fails. Returns its output if captured. */
function run(command, commandArguments, { captures = false } = {}) {
  // One command line through the shell (npm and npx are .cmd files on Windows); the words are this
  // script's own, so nothing needs escaping
  const result = spawnSync([command, ...commandArguments].join(" "), {
    cwd: projectPath,
    env: NETWORK_ENVIRONMENT,
    shell: true,
    stdio: captures ? ["ignore", "pipe", "inherit"] : "inherit",
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(`"${command} ${commandArguments.join(" ")}" failed.`);
  }
  return result.stdout ?? "";
}

function stop(message) {
  console.error(message);
  process.exit(1);
}
