from app.services.layout_generator import generate_futbix_event
from app.services.pathfinder import compute_multi_stop_route


def test_futbix_layout_has_36_booths_and_connected_graph():
    ev = generate_futbix_event()
    assert len(ev.booths) == 36
    assert len(ev.facilities) == 5

    # Every booth door must be reachable from Main Entrance
    for b in ev.booths:
        route = compute_multi_stop_route(
            ev.graph,
            "fac_fac-entrance",
            [(b.id, f"door_{b.id}", b.companyName)],
        )
        assert route is not None, f"Booth {b.id} is unreachable"
        assert route.totalDistanceMeters > 0
        assert len(route.coordinates) >= 2


def test_multi_stop_tour_optimization():
    ev = generate_futbix_event()
    route = compute_multi_stop_route(
        ev.graph,
        "fac_fac-entrance",
        [
            ("D-08", "door_D-08", "MechMind Labs"),
            ("A-01", "door_A-01", "NeuroGrid Robotics"),
            ("S-02", "door_S-02", "Aegis Cloud Global"),
        ],
    )
    assert route is not None
    assert len(route.orderedStopIds) == 3
    assert set(route.orderedStopIds) == {"D-08", "A-01", "S-02"}
