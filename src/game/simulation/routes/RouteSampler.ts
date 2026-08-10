import type { PathDefinition, Point } from '../../../content/schemas/mapSchema';

interface RouteSegment {
  start: Point;
  end: Point;
  startDistance: number;
  length: number;
  directionX: number;
  directionY: number;
}

export class RouteSampler {
  readonly totalLength: number;
  private readonly segments: readonly RouteSegment[];

  constructor(path: Readonly<PathDefinition>) {
    const segments: RouteSegment[] = [];
    let distance = 0;
    const points =
      path.curveType === 'catmull-rom'
        ? sampleCatmullRom(path.points)
        : path.points;

    for (let index = 1; index < points.length; index += 1) {
      const start = points[index - 1] as Point;
      const end = points[index] as Point;
      const deltaX = end.x - start.x;
      const deltaY = end.y - start.y;
      const length = Math.hypot(deltaX, deltaY);

      if (length === 0) continue;

      segments.push({
        start,
        end,
        startDistance: distance,
        length,
        directionX: deltaX / length,
        directionY: deltaY / length,
      });
      distance += length;
    }

    if (segments.length === 0) {
      throw new Error(`路径 ${path.id} 不包含有效线段`);
    }

    this.segments = segments;
    this.totalLength = distance;
  }

  sample(distance: number, laneOffset = 0): Point {
    const clampedDistance = Math.min(Math.max(distance, 0), this.totalLength);
    const segment =
      this.segments.find(
        (candidate) =>
          clampedDistance <= candidate.startDistance + candidate.length,
      ) ?? this.segments[this.segments.length - 1];

    if (!segment) {
      throw new Error('路径采样器没有有效线段');
    }

    const localDistance = clampedDistance - segment.startDistance;
    const ratio = Math.min(Math.max(localDistance / segment.length, 0), 1);
    const baseX = segment.start.x + (segment.end.x - segment.start.x) * ratio;
    const baseY = segment.start.y + (segment.end.y - segment.start.y) * ratio;

    return {
      x: baseX - segment.directionY * laneOffset,
      y: baseY + segment.directionX * laneOffset,
    };
  }
}

function sampleCatmullRom(points: readonly Point[]): Point[] {
  const result: Point[] = [];
  const subdivisions = 12;

  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[Math.max(0, index - 1)] as Point;
    const start = points[index] as Point;
    const end = points[index + 1] as Point;
    const next = points[Math.min(points.length - 1, index + 2)] as Point;

    for (let segment = 0; segment < subdivisions; segment += 1) {
      const t = segment / subdivisions;
      result.push({
        x: catmull(previous.x, start.x, end.x, next.x, t),
        y: catmull(previous.y, start.y, end.y, next.y, t),
      });
    }
  }

  const finalPoint = points[points.length - 1];
  if (finalPoint) result.push({ ...finalPoint });
  return result;
}

function catmull(
  previous: number,
  start: number,
  end: number,
  next: number,
  t: number,
): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * start +
      (-previous + end) * t +
      (2 * previous - 5 * start + 4 * end - next) * t2 +
      (-previous + 3 * start - 3 * end + next) * t3)
  );
}
