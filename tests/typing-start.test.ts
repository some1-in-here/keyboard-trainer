import { describe, expect, it } from "vitest";
import { getTypingStartAction } from "../frontend/src/scripts/modules/typingStart";

const key = (value: string, code = "KeyA", overrides = {}) => ({
  key: value, code, repeat: false, ctrlKey: false, metaKey: false, altKey: false, isComposing: false, ...overrides,
});

describe("typing start", () => {
  it.each([["Apple", "A", "KeyA"], ["apple", "a", "KeyA"], ["  123", "1", "Digit1"], ["! Hello", "!", "Digit1"]])(
    "consumes the matching first character of %s", (text, value, code) => {
      expect(getTypingStartAction(text, key(value, code))).toBe("first-key");
    }
  );

  it("does not start on an incorrect character or incorrect case", () => {
    expect(getTypingStartAction("Apple", key("a"))).toBeNull();
    expect(getTypingStartAction("Apple", key("b", "KeyB"))).toBeNull();
  });

  it.each([[" ", "Space"], ["Enter", "Enter"]])("preserves the %s shortcut", (value, code) => {
    expect(getTypingStartAction("Apple", key(value, code))).toBe("shortcut");
  });

  it.each(["", "  ", "\n\t"])("does not start with empty text (%s)", text => {
    expect(getTypingStartAction(text, key("A"))).toBeNull();
    expect(getTypingStartAction(text, key("Enter", "Enter"))).toBeNull();
  });

  it.each(["repeat", "ctrlKey", "metaKey", "altKey", "isComposing"])("ignores %s", flag => {
    expect(getTypingStartAction("Apple", key("A", "KeyA", { [flag]: true }))).toBeNull();
  });
});
