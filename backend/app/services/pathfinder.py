import heapq
import math
from app.schemas.expo import (
    ComputedRouteSchema,
    NavGraphSchema,
    RouteStepSchema,
)
from app.services.layout_generator import meters_to_lng_lat

WALK_SPEED_MPS = 1.2


def _dist(graph: NavGraphSchema, a_id: str, b_id: str) -> float:
    a = graph.nodes[a_id]
    b = graph.nodes[b_id]
    return math.hypot(a.x - b.x, a.y - b.y)


def astar_path(
    graph: NavGraphSchema, start_id: str, goal_id: str
) -> tuple[list[str], float] | None:
    if start_id not in graph.nodes or goal_id not in graph.nodes:
        return None
    if start_id == goal_id:
        return [start_id], 0.0

    open_heap: list[tuple[float, str]] = [(0.0, start_id)]
    came_from: dict[str, str] = {}
    g_score: dict[str, float] = {start_id: 0.0}

    while open_heap:
        _, current = heapq.heappop(open_heap)
        if current == goal_id:
            path = [current]
            while current in came_from:
                current = came_from[current]
                path.append(current)
            path.reverse()
            return path, g_score[goal_id]

        for edge in graph.adjacency.get(current, []):
            tentative_g = g_score[current] + edge.weight
            if tentative_g < g_score.get(edge.to, float("inf")):
                came_from[edge.to] = current
                g_score[edge.to] = tentative_g
                f_score = tentative_g + _dist(graph, edge.to, goal_id)
                heapq.heappush(open_heap, (f_score, edge.to))

    return None


def compute_multi_stop_route(
    graph: NavGraphSchema,
    start_node_id: str,
    stops: list[tuple[str, str, str]],  # (stop_id, node_id, label)
) -> ComputedRouteSchema | None:
    if not stops:
        return None

    remaining = list(stops)
    ordered_ids: list[str] = []
    full_nodes: list[str] = []
    steps: list[RouteStepSchema] = []
    total_dist = 0.0
    current = start_node_id

    while remaining:
        best_idx = 0
        best_res: tuple[list[str], float] | None = None
        for i, (_, node_id, _) in enumerate(remaining):
            res = astar_path(graph, current, node_id)
            if res and (best_res is None or res[1] < best_res[1]):
                best_res = res
                best_idx = i

        if best_res is None:
            break

        stop_id, node_id, label = remaining.pop(best_idx)
        ordered_ids.append(stop_id)
        path_nodes, leg_dist = best_res
        total_dist += leg_dist

        start_pt = graph.nodes[path_nodes[0]]
        end_pt = graph.nodes[path_nodes[-1]]
        steps.append(
            RouteStepSchema(
                instruction=f"Walk {round(leg_dist)}m to {label}",
                distanceMeters=round(leg_dist, 1),
                from_point={"x": start_pt.x, "y": start_pt.y},
                to_point={"x": end_pt.x, "y": end_pt.y},
            )
        )

        if not full_nodes:
            full_nodes.extend(path_nodes)
        else:
            full_nodes.extend(path_nodes[1:])
        current = node_id

    if not full_nodes:
        return None

    coords = [meters_to_lng_lat(graph.nodes[nid].x, graph.nodes[nid].y) for nid in full_nodes]
    return ComputedRouteSchema(
        nodeIds=full_nodes,
        coordinates=coords,
        totalDistanceMeters=round(total_dist, 1),
        estimatedWalkSeconds=max(5, round(total_dist / WALK_SPEED_MPS)),
        steps=steps,
        orderedStopIds=ordered_ids,
    )
