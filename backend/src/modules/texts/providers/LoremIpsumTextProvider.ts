import {LoremIpsum} from "lorem-ipsum";
import type {TextProvider, TextRequest} from "../TextProvider.js";

export class LoremIpsumTextProvider implements TextProvider {
    private readonly generator = new LoremIpsum({
        wordsPerSentence: {min: 6, max: 12},
    });

    async getText({sentenceCount}: TextRequest): Promise<string> {
        if (!Number.isSafeInteger(sentenceCount) || sentenceCount < 1 || sentenceCount > 5) {
            throw new RangeError("Sentence count must be between 1 and 5");
        }

        return this.generator.generateSentences(sentenceCount).trim();
    }
}
