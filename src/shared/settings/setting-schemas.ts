import { z } from "zod";
import { isPlainObject } from "@shared/json/plain-object";

// The rules settings share, written once for every section in both processes. A field of a section is a
// Zod schema with `.catch(default)`: a valid stored value is kept, anything else (missing, from an older
// version, damaged) gives the default. The helpers below are the rules that repeat.

/** A setting's lowest and highest value. */
interface SettingRange {
  minimum: number;
  maximum: number;
}

/**
 * An object of settings: each field reads as its schema says (with `.catch`, its default when missing or
 * not valid), fields that aren't described are dropped, and anything that isn't an object gives every
 * field's default.
 */
export function completeObject<TShape extends z.ZodRawShape>(shape: TShape) {
  return z.preprocess((value) => (isPlainObject(value) ? value : {}), z.object(shape));
}

/** A number within the range (both ends included), or the fallback. */
export function numberInRangeSetting(range: SettingRange, fallback: number) {
  return z.number().min(range.minimum).max(range.maximum).catch(fallback);
}

/** One of the listed values (e.g. the values of a list's options), or the fallback. */
export function oneOfSetting<TValue extends string | number>(
  values: readonly TValue[],
  fallback: TValue,
) {
  return z.custom<TValue>((value) => values.some((listed) => listed === value)).catch(fallback);
}

/**
 * A list keeping only its valid entries (a damaged one is left out); not valid itself unless it is a
 * list, so add `.catch(...)` for what anything else gives.
 */
export function listOfValid<TEntry extends z.ZodType>(entrySchema: TEntry) {
  return z.array(z.unknown()).transform((entries): z.output<TEntry>[] =>
    entries.flatMap((entry) => {
      const result = entrySchema.safeParse(entry);
      return result.success ? [result.data] : [];
    }),
  );
}

/**
 * A record (values by id or name) keeping only its valid values; not valid itself unless it is an
 * object, so add `.catch(...)` for what anything else gives.
 */
export function recordOfValid<TValue extends z.ZodType>(valueSchema: TValue) {
  return z.record(z.string(), z.unknown()).transform((record): Record<string, z.output<TValue>> =>
    Object.fromEntries(
      Object.entries(record).flatMap(([key, value]) => {
        const result = valueSchema.safeParse(value);
        return result.success ? [[key, result.data]] : [];
      }),
    ),
  );
}
