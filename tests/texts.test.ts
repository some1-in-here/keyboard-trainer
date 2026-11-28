import {describe, expect, it} from "vitest";
import {
    LoremIpsumTextProvider
} from "../backend/src/modules/texts/providers/LoremIpsumTextProvider";

describe("LoremIpsumTextProvider", () => {
    const provider = new LoremIpsumTextProvider();

    it.each([1, 2, 3, 4, 5])("generates exactly %i sentences", async sentenceCount => {
        const text = await provider.getText({sentenceCount});

        expect(text.match(/\./g)).toHaveLength(sentenceCount);
        expect(text).toMatch(/^[A-Z][A-Za-z ,.-]*\.$/);
        expect(text.trim()).toBe(text);
        expect(text.split(". ").every(sentence => sentence.trim().length > 0)).toBe(true);
    });

    it.each([0, -1, 1.5, Number.NaN, 6])("rejects invalid counts (%s)", async sentenceCount => {
        await expect(provider.getText({sentenceCount})).rejects.toThrow(RangeError);
    });
});
