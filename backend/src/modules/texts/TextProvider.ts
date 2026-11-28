export interface TextRequest {
    sentenceCount: number;
}

export interface TextProvider {
    getText(request: TextRequest): Promise<string>;
}
