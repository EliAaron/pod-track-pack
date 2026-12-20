import { LabeledField } from "@/components/labeled-field";
import { OptionalNumberInput } from "@/components/optional-number-input";
import { SettingSwitch } from "@/components/setting-switch";
import { Input } from "@/components/ui/input";
import type { ChannelDraft } from "./use-channel-draft";

/** Props of the channel editor's parts. */
interface ChannelDraftProps {
  draft: ChannelDraft;
}

/**
 * The channel's own settings in the channel editor: name, album, how long its episodes stay worth
 * hearing, the length filter, and its two options.
 */
export function ChannelSettingsFields({ draft }: ChannelDraftProps) {
  const { channel, changeChannel } = draft;
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
      <LabeledField label="Name">
        <Input
          dir="auto"
          value={channel.name}
          placeholder="e.g. News"
          onChange={(event) => changeChannel({ name: event.target.value })}
        />
      </LabeledField>
      <LabeledField
        label="Album on the player"
        note="What its MP3 files are tagged with. Empty for the channel's name."
      >
        <Input
          dir="auto"
          value={channel.tagName}
          placeholder={channel.name.trim()}
          onChange={(event) => changeChannel({ tagName: event.target.value })}
        />
      </LabeledField>
      <LabeledField
        label="Worth hearing for (days)"
        note="Empty for always: then what comes out from now on counts as new."
      >
        <OptionalNumberInput
          value={channel.relevanceDays}
          minimum={1}
          placeholder="Always"
          onChange={(relevanceDays) => changeChannel({ relevanceDays })}
        />
      </LabeledField>
      <LengthFilterFields draft={draft} />
      <ChannelOptionSwitches draft={draft} />
    </div>
  );
}

/** The length filter: the shortest and the longest episode taken, in minutes; either may be left empty. */
function LengthFilterFields({ draft }: ChannelDraftProps) {
  const { channel, changeChannel } = draft;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-muted-foreground">Length (minutes)</span>
      <div className="flex items-center gap-2">
        <OptionalNumberInput
          value={channel.minimumLengthMinutes}
          minimum={0}
          placeholder="From any"
          onChange={(minimumLengthMinutes) => changeChannel({ minimumLengthMinutes })}
        />
        <span className="text-muted-foreground">to</span>
        <OptionalNumberInput
          value={channel.maximumLengthMinutes}
          minimum={1}
          placeholder="Any"
          onChange={(maximumLengthMinutes) => changeChannel({ maximumLengthMinutes })}
        />
      </div>
      <span className="text-xs text-muted-foreground">
        Shorter and longer episodes are left out, on every source.
      </span>
    </div>
  );
}

/** The channel's two options, each a switch. */
function ChannelOptionSwitches({ draft }: ChannelDraftProps) {
  const { channel, changeChannel } = draft;
  return (
    <div className="flex flex-col gap-3 sm:col-span-2">
      <SettingSwitch
        label="Download new episodes without asking"
        isOn={channel.isDownloadedAutomatically}
        onChange={(isDownloadedAutomatically) => changeChannel({ isDownloadedAutomatically })}
        tooltip="After every check, the channel's new episodes are downloaded by themselves."
      />
      <SettingSwitch
        label="Put the date before the title"
        isOn={channel.isDatePutBeforeTitle}
        onChange={(isDatePutBeforeTitle) => changeChannel({ isDatePutBeforeTitle })}
        tooltip={'The tagged title starts with the day, e.g. "19.12 Morning briefing".'}
      />
    </div>
  );
}
