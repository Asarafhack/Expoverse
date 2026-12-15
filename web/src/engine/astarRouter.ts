import type { ComputedRoute, NavGraph, NavNode, RouteStep } from '../types/expo';
import { metersToLngLat } from './mapProjection';

const WALK_SPEED_MPS = 1.2;

function euclidean(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/**
 * Find the closest graph node to an arbitrary (x, y) meter coordinate.
 */
export function findNearestNode(graph: NavGraph, x: number, y: number): NavNode | null {
  let best: NavNode | null = null;
  let bestDist = Infinity;
  for (const node of Object.values(graph.nodes)) {
    const d = euclidean(node, { x, y });
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

/**
 * Standard A* shortest path between two node IDs in <2ms.
 */
export function astarPath(
  graph: NavGraph,
  startId: string,
  goalId: string
): { nodeIds: string[]; distance: number } | null {
  if (!graph.nodes[startId] || !graph.nodes[goalId]) return null;
  if (startId === goalId) return { nodeIds: [startId], distance: 0 };

  const openSet = new Set<string>([startId]);
  const cameFrom: Record<string, string> = {};
  const gScore: Record<string, number> = { [startId]: 0 };
  const fScore: Record<string, number> = {
    [startId]: euclidean(graph.nodes[startId], graph.nodes[goalId]),
  };

  while (openSet.size > 0) {
    let current = '';
    let lowestF = Infinity;
    for (const id of openSet) {
      const f = fScore[id] ?? Infinity;
      if (f < lowestF) {
        lowestF = f;
        current = id;
      }
    }

    if (current === goalId) {
      const path: string[] = [current];
      while (cameFrom[current]) {
        current = cameFrom[current];
        path.unshift(current);
      }
      return { nodeIds: path, distance: gScore[goalId] };
    }

    openSet.delete(current);
    const neighbors = graph.adjacency[current] ?? [];
    for (const edge of neighbors) {
      const tentativeG = (gScore[current] ?? Infinity) + edge.weight;
      if (tentativeG < (gScore[edge.to] ?? Infinity)) {
        cameFrom[edge.to] = current;
        gScore[edge.to] = tentativeG;
        fScore[edge.to] = tentativeG + euclidean(graph.nodes[edge.to], graph.nodes[goalId]);
        openSet.add(edge.to);
      }
    }
  }

  return null;
}

function cardinalDirection(dx: number, dy: number): string {
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx > 0 ? 'East' : 'West';
  }
  return dy > 0 ? 'North' : 'South';
}

function turnInstruction(
  prevVec: { dx: number; dy: number } | null,
  currVec: { dx: number; dy: number }
): string {
  if (!prevVec) {
    return `Head ${cardinalDirection(currVec.dx, currVec.dy)}`;
  }
  const cross = prevVec.dx * currVec.dy - prevVec.dy * currVec.dx;
  const dot = prevVec.dx * currVec.dx + prevVec.dy * currVec.dy;
  const angle = Math.atan2(cross, dot) * (180 / Math.PI);
  if (Math.abs(angle) < 25) return 'Continue straight';
  if (angle > 25) return 'Turn left';
  return 'Turn right';
}

function corridorName(a: NavNode, b: NavNode): string {
  const midX = (a.x + b.x) / 2;
  const midY = (a.y + b.y) / 2;
  if (Math.abs(midX - 50) <= 3.5 && Math.abs(a.x - b.x) < 2) return 'on Central Boulevard';
  if (Math.abs(midY - 15) <= 2 && Math.abs(a.y - b.y) < 2) return 'onto Aisle 1';
  if (Math.abs(midY - 30) <= 2 && Math.abs(a.y - b.y) < 2) return 'onto Aisle 2';
  if (Math.abs(midY - 45) <= 2 && Math.abs(a.y - b.y) < 2) return 'onto Aisle 3';
  if (Math.abs(midY - 4) <= 2 && Math.abs(a.y - b.y) < 2) return 'along Registration Promenade';
  return '';
}

function buildSteps(graph: NavGraph, nodeIds: string[], destinationLabel?: string): RouteStep[] {
  if (nodeIds.length < 2) return [];
  const steps: RouteStep[] = [];

  // Collapse collinear segments into clean human-readable legs
  let segStart = graph.nodes[nodeIds[0]];
  let prevNode = segStart;
  let prevDir: { dx: number; dy: number } | null = null;
  let accDist = 0;

  for (let i = 1; i < nodeIds.length; i++) {
    const curr = graph.nodes[nodeIds[i]];
    const dx = curr.x - prevNode.x;
    const dy = curr.y - prevNode.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.05) {
      prevNode = curr;
      continue;
    }

    const currDir = { dx: dx / dist, dy: dy / dist };
    const isLast = i === nodeIds.length - 1;

    if (prevDir) {
      const dot = prevDir.dx * currDir.dx + prevDir.dy * currDir.dy;
      if (dot < 0.92) {
        // Flush previous segment before turning
        const turn = turnInstruction(
          steps.length === 0 ? null : prevDir,
          currDir
        );
        const where = corridorName(segStart, prevNode);
        steps.push({
          instruction: `${steps.length === 0 ? 'Walk' : 'Continue'} ${Math.round(accDist)}m ${cardinalDirection(prevNode.x - segStart.x, prevNode.y - segStart.y)} ${where}`.trim(),
          distanceMeters: Math.round(accDist * 10) / 10,
          from: { x: segStart.x, y: segStart.y },
          to: { x: prevNode.x, y: prevNode.y },
        });
        segStart = prevNode;
        accDist = dist;
        if (isLast) {
          const destText = destinationLabel ? ` to ${destinationLabel}` : '';
          steps.push({
            instruction: `${turn} and walk ${Math.max(1, Math.round(accDist))}m${destText}`,
            distanceMeters: Math.round(accDist * 10) / 10,
            from: { x: segStart.x, y: segStart.y },
            to: { x: curr.x, y: curr.y },
          });
        }
        prevDir = currDir;
        prevNode = curr;
        continue;
      }
    }

    accDist += dist;
    prevDir = currDir;
    prevNode = curr;

    if (isLast) {
      const where = corridorName(segStart, curr);
      const destText = destinationLabel ? ` to ${destinationLabel}` : '';
      steps.push({
        instruction: `Walk ${Math.max(1, Math.round(accDist))}m ${cardinalDirection(curr.x - segStart.x, curr.y - segStart.y)} ${where}${destText}`.replace(/\s+/g, ' ').trim(),
        distanceMeters: Math.round(accDist * 10) / 10,
        from: { x: segStart.x, y: segStart.y },
        to: { x: curr.x, y: curr.y },
      });
    }
  }

  return steps;
}

/**
 * Compute single-stop or multi-stop Nearest-Neighbor optimized route from a start node.
 */
export function computeMultiStopRoute(
  graph: NavGraph,
  startNodeId: string,
  stopTargets: Array<{ id: string; nodeId: string; label: string }>
): ComputedRoute | null {
  if (stopTargets.length === 0) return null;

  const remaining = [...stopTargets];
  const orderedStops: typeof stopTargets = [];
  const fullNodeIds: string[] = [];
  const allSteps: RouteStep[] = [];
  let totalDist = 0;
  let currentId = startNodeId;

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestPath: { nodeIds: string[]; distance: number } | null = null;

    for (let i = 0; i < remaining.length; i++) {
      const res = astarPath(graph, currentId, remaining[i].nodeId);
      if (res && (!bestPath || res.distance < bestPath.distance)) {
        bestPath = res;
        bestIdx = i;
      }
    }

    if (!bestPath) break;

    const chosen = remaining.splice(bestIdx, 1)[0];
    orderedStops.push(chosen);
    totalDist += bestPath.distance;

    const legSteps = buildSteps(graph, bestPath.nodeIds, chosen.label);
    allSteps.push(...legSteps);

    if (fullNodeIds.length === 0) {
      fullNodeIds.push(...bestPath.nodeIds);
    } else {
      fullNodeIds.push(...bestPath.nodeIds.slice(1));
    }

    currentId = chosen.nodeId;
  }

  if (fullNodeIds.length === 0) return null;

  const meterPoints = fullNodeIds.map((id) => ({
    x: graph.nodes[id].x,
    y: graph.nodes[id].y,
  }));

  const coordinates = meterPoints.map((p) => metersToLngLat(p.x, p.y));

  return {
    nodeIds: fullNodeIds,
    coordinates,
    meterPoints,
    totalDistanceMeters: Math.round(totalDist * 10) / 10,
    estimatedWalkSeconds: Math.max(5, Math.round(totalDist / WALK_SPEED_MPS)),
    steps: allSteps,
    orderedStopIds: orderedStops.map((s) => s.id),
  };
}
