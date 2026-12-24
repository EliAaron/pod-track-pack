/** A newer version's notes ("What's new"), as plain text in a box that scrolls when long. */
export function ReleaseNotes({ text }: { text: string }) {
  return (
    <p className="max-h-48 animate-in overflow-y-auto rounded-md bg-white/5 p-3 text-xs whitespace-pre-line text-muted-foreground duration-standard fade-in scheme-dark">
      {text || "No release notes."}
    </p>
  );
}
