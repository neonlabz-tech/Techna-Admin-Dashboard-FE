function toMinutes(hhmm?: string): number {
  const [h, m] = (hhmm || '09:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export interface EventColumnPlacement {
  col: number;
  totalCols: number;
}

/**
 * Computes side-by-side column placements for overlapping calendar events in a single day.
 */
export function computeDayOverlapLayout<
  T extends { startTime?: string; endTime?: string },
>(items: T[], getKey: (item: T) => string): Map<string, EventColumnPlacement> {
  const result = new Map<string, EventColumnPlacement>();
  if (items.length === 0) return result;

  const sorted = items
    .map((item) => {
      const start = toMinutes(item.startTime);
      const end = Math.max(start + 30, toMinutes(item.endTime || '10:00'));
      return { key: getKey(item), start, end };
    })
    .sort((a, b) => a.start - b.start || b.end - a.end);

  let cluster: typeof sorted = [];
  let clusterEnd = -1;

  const flushCluster = () => {
    if (cluster.length === 0) return;
    const colEnds: number[] = [];
    const assigned: Array<{ key: string; col: number }> = [];

    for (const ev of cluster) {
      let col = colEnds.findIndex((end) => end <= ev.start);
      if (col === -1) {
        col = colEnds.length;
        colEnds.push(ev.end);
      } else {
        colEnds[col] = ev.end;
      }
      assigned.push({ key: ev.key, col });
    }

    const totalCols = Math.max(1, colEnds.length);
    for (const a of assigned) {
      result.set(a.key, { col: a.col, totalCols });
    }
  };

  for (const ev of sorted) {
    if (cluster.length === 0 || ev.start < clusterEnd) {
      cluster.push(ev);
      clusterEnd = Math.max(clusterEnd, ev.end);
    } else {
      flushCluster();
      cluster = [ev];
      clusterEnd = ev.end;
    }
  }
  flushCluster();

  return result;
}
