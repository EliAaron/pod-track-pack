import type { Channel, Source, TitleFilter, TitleTermsPlace } from "@shared/channels/channel";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import { isSourceOptionOn, SOURCE_KINDS } from "@shared/sources/source-kinds";
import { OptionSelect } from "@/components/option-select";
import { SettingCheckbox } from "@/components/setting-checkbox";
import { TermsInput } from "@/components/terms-input";
import { WithTooltip } from "@/components/with-tooltip";
import type { SettingOption } from "@/settings/setting-options";
import { LengthRangeFields } from "./length-range-fields";
import { SourceFilterPreview } from "./source-filter-preview";
import { useSourceEpisodes } from "./use-source-episodes";

/** Where in a title a filter's words are looked for, as the editor names the two places. */
const TERMS_PLACE_OPTIONS: readonly SettingOption<TitleTermsPlace>[] = [
  { value: "anywhere", label: "anywhere in the title" },
  { value: "start", label: "at the title's start" },
];

/** Props of `SourceFilterEditor`. */
interface SourceFilterEditorProps {
  /** The source as it is being edited. */
  source: Source;
  /** The channel as it is being edited (its length filter shows in the preview too). */
  channel: Channel;
  /** The episodes the source's preview gave, when it was only just added. */
  previewedEpisodes: readonly ListedEpisode[] | undefined;
  onChange: (changes: Partial<Source>) => void;
}

/**
 * A source's filters: the words its titles must have and the words that leave a title out, its own length
 * limits, its kind's own choices (a YouTube source's Shorts and live broadcasts), and which of its latest
 * episodes pass.
 */
export function SourceFilterEditor({
  source,
  channel,
  previewedEpisodes,
  onChange,
}: SourceFilterEditorProps) {
  const episodes = useSourceEpisodes(source.id, previewedEpisodes);
  const { titleFilter } = source;
  const changeTitleFilter = (changes: Partial<TitleFilter>) =>
    onChange({ titleFilter: { ...titleFilter, ...changes } });

  return (
    <div className="flex animate-in flex-col gap-3 border-t border-white/10 p-3 duration-standard fade-in">
      <TitleTermsRow
        label="Take titles that have any of"
        placeholder="every title (words or phrases, with commas between them)"
        terms={titleFilter.includedTerms}
        place={titleFilter.includedTermsPlace}
        onTermsChange={(includedTerms) => changeTitleFilter({ includedTerms })}
        onPlaceChange={(includedTermsPlace) => changeTitleFilter({ includedTermsPlace })}
      />
      <TitleTermsRow
        label="Leave out titles that have any of"
        placeholder="none"
        terms={titleFilter.excludedTerms}
        place={titleFilter.excludedTermsPlace}
        onTermsChange={(excludedTerms) => changeTitleFilter({ excludedTerms })}
        onPlaceChange={(excludedTermsPlace) => changeTitleFilter({ excludedTermsPlace })}
      />
      <LengthRangeFields
        label="Length on this source (minutes)"
        limits={source}
        note="E.g. a show's full episodes among its short clips. The channel's length applies too."
        onChange={onChange}
      />
      <SourceKindOptions source={source} onChange={onChange} />
      <SourceFilterPreview source={source} channel={channel} episodes={episodes} />
    </div>
  );
}

/** Props of `TitleTermsRow`. */
interface TitleTermsRowProps {
  /** What the words do, e.g. "Take titles that have any of". */
  label: string;
  placeholder: string;
  terms: readonly string[];
  place: TitleTermsPlace;
  onTermsChange: (terms: string[]) => void;
  onPlaceChange: (place: TitleTermsPlace) => void;
}

/** One list of words of a title filter: what they do, the words, and where in a title they are looked for. */
function TitleTermsRow({
  label,
  placeholder,
  terms,
  place,
  onTermsChange,
  onPlaceChange,
}: TitleTermsRowProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-muted-foreground">{label}</span>
      <div className="flex flex-wrap items-center gap-2">
        <TermsInput
          label={label}
          terms={terms}
          placeholder={placeholder}
          onChange={onTermsChange}
          className="min-w-48 flex-1"
        />
        <OptionSelect
          label={`${label}: where`}
          value={place}
          options={TERMS_PLACE_OPTIONS}
          onChange={onPlaceChange}
          className="w-48"
        />
      </div>
    </div>
  );
}

/** The on/off choices of the source's kind (none for most kinds). */
function SourceKindOptions({
  source,
  onChange,
}: Pick<SourceFilterEditorProps, "source" | "onChange">) {
  const kindOptions = SOURCE_KINDS[source.kindId].options;
  if (kindOptions.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-2">
      {kindOptions.map((option) => (
        <WithTooltip key={option.id} text={option.description}>
          <span>
            <SettingCheckbox
              label={option.label}
              isChecked={isSourceOptionOn(source, option.id)}
              onChange={(isChecked) =>
                onChange({ options: { ...source.options, [option.id]: isChecked } })
              }
            />
          </span>
        </WithTooltip>
      ))}
    </div>
  );
}
