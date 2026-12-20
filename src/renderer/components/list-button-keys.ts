import type { KeyboardEvent } from "react";

/** How far each arrow key steps through a list's options: Up to the one before, Down to the one after. */
const OPTION_STEPS_BY_KEY: Readonly<Record<string, number>> = { ArrowUp: -1, ArrowDown: 1 };

/**
 * Returns the key handler of a drop-down list's button, which has the keyboard focus only while its
 * list is closed. Up and Down choose the option before or after the chosen one at once, as a Windows
 * list does (the list library would open the list instead); at the list's end they do nothing. A
 * letter does nothing to the list (the library would pick the option that begins with it). Enter,
 * Space, and Alt+Down open the list, as the library has it.
 *
 * `values` are the options' values in the list's order, `chosenValue` the one chosen now.
 */
export function createListButtonKeyHandler<TValue>(
  values: readonly TValue[],
  chosenValue: TValue,
  onChange: (value: TValue) => void,
): (event: KeyboardEvent<HTMLButtonElement>) => void {
  return (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const step = OPTION_STEPS_BY_KEY[event.key];
    if (step !== undefined) {
      // Marks the key as used: the list library then leaves the list closed
      event.preventDefault();
      const neighborValue = values[values.indexOf(chosenValue) + step];
      if (neighborValue !== undefined) {
        onChange(neighborValue);
      }
    } else if (isTypedCharacter(event.key)) {
      // Stops the list library from picking an option by the letter
      event.preventDefault();
    }
  };
}

/** True for a key that types one character (a letter, a digit), but for Space, which opens the list. */
function isTypedCharacter(key: string): boolean {
  return key.length === 1 && key !== " ";
}
