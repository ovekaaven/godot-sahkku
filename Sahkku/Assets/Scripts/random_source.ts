import { randi_range } from "godot";
import { BotRandomSource, IRandomSource } from "sahkku";

export default class RandomSource implements IRandomSource, BotRandomSource {
    private readonly faceCount: number;

    constructor(faceCount: number) {
        this.faceCount = Math.max(1, faceCount);
    }

    nextDieFaceIndex(): number {
        return randi_range(0, this.faceCount - 1);
    }

    nextInt(minimumInclusive: number, maximumExclusive: number): number {
        if (maximumExclusive <= minimumInclusive) return minimumInclusive - 1;
        return randi_range(minimumInclusive, maximumExclusive - 1);
    }
}
