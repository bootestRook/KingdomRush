import type { RandomSource } from './RandomSource';

const ZERO_SEED_FALLBACK = 0x6d2b79f5;

export class SeededRandom implements RandomSource {
  private state: number;

  constructor(seed: number) {
    this.state = seed | 0 || ZERO_SEED_FALLBACK;
  }

  nextFloat(): number {
    let value = this.state;
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    this.state = value | 0;
    return (value >>> 0) / 0x1_0000_0000;
  }

  nextInt(min: number, max: number): number {
    if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
      throw new RangeError('nextInt 需要有效的闭区间整数');
    }

    return min + Math.floor(this.nextFloat() * (max - min + 1));
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new RangeError('不能从空集合选择随机项');
    }

    return items[this.nextInt(0, items.length - 1)] as T;
  }
}
