export function calculateStatistics(correct: number, mistakes: number, elapsedMs: number) {
    return {
        speed: elapsedMs > 0 ? Math.floor(correct * 60000 / elapsedMs) : 0,
        accuracy: correct + mistakes ? Math.floor(100 * correct / (correct + mistakes)) : 100
    };
}
