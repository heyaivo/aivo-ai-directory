"""How much ice does one winter make if ice floats, and if it sinks? One-dimensional estimates."""
from math import sqrt
RHO_ICE, L, K = 917.0, 334e3, 2.2      # kg/m3, J/kg, W/m/K
COLD, DAYS, H_AIR = 10.0, 90, 20.0     # degrees below freezing, winter length, surface heat-loss coefficient W/m2/K (windy, assumed)


def results():
    s = DAYS * 86400
    floats = sqrt(2 * K * COLD * s / (RHO_ICE * L))            # Stefan: ice grows only through its own lid (upper limit, no snow)
    x, dt = 0.01, 60                                           # numerical cross-check, starting from a 1 cm skin
    for _ in range(int(s / dt)):
        x += K * COLD / x * dt / (RHO_ICE * L)
    assert abs(x - floats) / floats < .02
    sinks = H_AIR * COLD * s / (RHO_ICE * L)                   # surface stays open water, so loss never slows
    return {"lid_m": floats, "sink_m": sinks, "ratio": sinks / floats, "expansion_pct": (1000 / RHO_ICE - 1) * 100}


if __name__ == "__main__":
    print(results())
