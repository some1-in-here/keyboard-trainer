export interface TypingKey {
  key: string;
  code: string;
}

type StartEvent = Pick<KeyboardEvent, "key" | "code" | "repeat" | "ctrlKey" | "metaKey" | "altKey" | "isComposing">;
export type TypingStartAction = "first-key" | "shortcut" | null;

export function getTypingStartAction(text: string, event: StartEvent): TypingStartAction {
  const firstCharacter = text.trim().charAt(0);
  if (!firstCharacter || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) {
    return null;
  }

  if (event.key === firstCharacter) return "first-key";
  if (event.code === "Enter" || event.code === "Space") return "shortcut";
  return null;
}
