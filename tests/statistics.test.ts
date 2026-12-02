import {describe, expect, it} from "vitest";
import {calculateStatistics} from "../frontend/src/scripts/modules/calculateStatistics";
import DataStatisticSpeed from "../frontend/src/scripts/modules/DataStatisticSpeed";
import {statisticsSchema} from "../backend/src/modules/statistics/routes";

describe("typing statistics", () => {
    it("calculates speed and nonnegative accuracy", () => {
        expect(calculateStatistics(30, 10, 30000)).toEqual({speed: 60, accuracy: 75});
        expect(calculateStatistics(0, 5, 1000).accuracy).toBe(0);
    });
    it("handles zero elapsed time", () => expect(calculateStatistics(0, 0, 0)).toEqual({
        speed: 0,
        accuracy: 100
    }));
    it("aggregates failed characters without NaN", () => {
        const data = new DataStatisticSpeed();
        data.setText("a");
        data.addStatisticData({char: "a", accuracy: 0});
        expect(data.getAvgStatistic().statistic[0]).toEqual({
            char: "a",
            speed: 0,
            accuracy: 0,
            totalNumber: 1,
            countMistakes: 1
        });
    });
    it("bounds and rejects duplicate character statistics", () => {
        const char = {char: "a", speed: 10, accuracy: 100, totalNumber: 1, countMistakes: 0};
        expect(statisticsSchema.safeParse({text: "a", statistic: [char, char]}).success).toBe(false);
        expect(statisticsSchema.safeParse({text: "a", statistic: Array.from({length: 257}, (_, i) => ({...char, char: String(i)}))}).success).toBe(false);
        expect(statisticsSchema.safeParse({text: "a", statistic: [char]}).success).toBe(true);
    });
    it("rejects impossible statistics", () => expect(statisticsSchema.safeParse({
        text: "a",
        statistic: [{
            char: "a",
            speed: 10,
            accuracy: 101,
            totalNumber: 1,
            countMistakes: 2
        }]
    }).success).toBe(false));
});
