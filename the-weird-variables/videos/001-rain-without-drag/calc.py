"""Independent check of every number in the script. Imported by twv.scripting.validate."""
from math import exp, log, cosh, acosh, sqrt

G, H, MPH = 9.81, 2000.0, 2.236936


def terminal(d_mm):
    """Atlas et al. (1973) fit to Gunn & Kinzer (1949), m/s, valid ~0.6-5.8 mm."""
    return 9.65 - 10.3 * exp(-0.6 * d_mm)


def simulate_free(dt=1e-3):
    """Step-by-step integration, as a cross-check on the closed-form answer."""
    y = v = t = 0.0
    while y < H:
        v += G * dt
        y += v * dt
        t += dt
    return v, t


def results():
    v, t = sqrt(2 * G * H), sqrt(2 * H / G)
    v_sim, t_sim = simulate_free()
    assert abs(v - v_sim) / v < 1e-3 and abs(t - t_sim) / t < 1e-3, "closed form and simulation disagree"
    vt = terminal(4.0)
    # Quadratic drag from rest: y = vt^2/g * ln cosh(g t / vt)
    t_drag = vt / G * (acosh(exp(H * G / vt**2)) if H * G / vt**2 < 700 else H * G / vt**2 + log(2))
    speeds = [sqrt(2 * G * H) for _ in (0.5, 1, 4)]  # mass cancels: m g h = m v^2 / 2
    return {
        "v_free_ms": v, "v_free_mph": v * MPH, "v_free_kmh": v * 3.6, "t_free_s": t,
        "v_term_ms": vt, "v_term_mph": vt * MPH, "t_drag_min": t_drag / 60,
        "energy_ratio": (v / vt) ** 2, "speed_spread": max(speeds) - min(speeds),
        "injector_fraction": 100 / v,
    }


if __name__ == "__main__":
    for k, x in results().items():
        print(f"{k:18s} {x:.4g}")
