export interface RandomSource {
  nextFloat(): number;
  nextInt(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
}
