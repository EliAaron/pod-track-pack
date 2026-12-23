import { LabeledField } from "@/components/labeled-field";
import { OptionalNumberInput } from "@/components/optional-number-input";
import { SettingSwitch } from "@/components/setting-switch";
import { Input } from "@/components/ui/input";
import { LengthRangeFields } from "./length-range-fields";
import type { ChannelDraft } from "./use-channel-draft";

/** Props of the channel editor's parts. */
interface ChannelDraftProps {
  draft: ChannelDraft;
}

/**
 * The channel's own settings in the channel editor: name, album, how long its episodes stay worth
 * hearing, the length filter, and whether its new episodes are downloaded without being asked.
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
      <LabeledField label="Album" note="Album tag of its MP3 files. Default: the channel name.">
        <Input
          dir="auto"
          value={channel.tagName}
          placeholder={channel.name.trim()}
          onChange={(event) => changeChannel({ tagName: event.target.value })}
        />
      </LabeledField>
      <LabeledField
        label="Relevant for (days)"
        note="Empty: always. Only episodes released from now on count as new."
      >
        <OptionalNumberInput
          value={channel.relevanceDays}
          minimum={1}
          placeholder="Always"
          onChange={(relevanceDays) => changeChannel({ relevanceDays })}
        />
      </LabeledField>
      <LengthFilterFields draft={draft} />
      <AutomaticDownloadSwitch draft={draft} />
    </div>
  );
}

/** The channel's length filter: the shortest and the longest episode taken, on every source. */
function LengthFilterFields({ draft }: ChannelDraftProps) {
  return (
    <LengthRangeFields
      label="Length (minutes)"
      limits={draft.channel}
      note="Applies to all sources."
      onChange={draft.changeChannel}
    />
  );
}

/** The switch that has the channel's new episodes downloaded without being asked. */
function AutomaticDownloadSwitch({ draft }: ChannelDraftProps) {
  const { channel, changeChannel } = draft;
  return (
    <div className="flex flex-col gap-3 sm:col-span-2">
      <SettingSwitch
        label="Download new episodes automatically"
        isOn={channel.isDownloadedAutomatically}
        onChange={(isDownloadedAutomatically) => changeChannel({ isDownloadedAutomatically })}
        tooltip="Runs after every check."
      />
    </div>
  );
}
