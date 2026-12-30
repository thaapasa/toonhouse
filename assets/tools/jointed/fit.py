"""Draws the outlines of Linocut again with fewer curves.

The app moves every point of a sleeve or a trouser leg on each frame, so each
curve that a drawing doesn't need makes the app slower. This is the curve fitting
of Philip J. Schneider from Graphics Gems.
"""

import numpy as np

# How far the new line can be from the old one, in part pixels.
TOLERANCE = 0.55
# A turn sharper than this stays a corner.
CORNER = np.cos(np.radians(38))


def bezier(p, u):
    u = np.asarray(u)[:, None]
    v = 1 - u
    return v**3 * p[0] + 3 * v**2 * u * p[1] + 3 * v * u**2 * p[2] + u**3 * p[3]


def unit(v):
    n = np.hypot(*v)
    return v / n if n > 1e-9 else np.zeros(2)


def solve(q, u, t0, t1):
    """The curve through the ends of `q` with the least distance to its points."""
    v = 1 - u
    b1, b2 = 3 * v**2 * u, 3 * v * u**2
    a0, a1 = b1[:, None] * t0, b2[:, None] * t1
    rest = q - ((v**3 + b1)[:, None] * q[0] + (b2 + u**3)[:, None] * q[-1])
    c = np.array([[(a0 * a0).sum(), (a0 * a1).sum()], [(a0 * a1).sum(), (a1 * a1).sum()]])
    x = np.array([(a0 * rest).sum(), (a1 * rest).sum()])
    length = np.hypot(*(q[-1] - q[0]))
    det = np.linalg.det(c)
    alpha = np.linalg.solve(c, x) if abs(det) > 1e-9 else np.zeros(2)
    if min(alpha) < 1e-3 * length:
        alpha = np.full(2, length / 3)
    return np.array([q[0], q[0] + alpha[0] * t0, q[-1] + alpha[1] * t1, q[-1]])


def closer(p, q, u):
    """Moves each `u` to the closest point of the curve, by one Newton step."""
    d1 = 3 * np.diff(p, axis=0)
    d2 = 2 * np.diff(d1, axis=0)
    v = 1 - u
    at = bezier(p, u) - q
    s1 = (v**2)[:, None] * d1[0] + (2 * v * u)[:, None] * d1[1] + (u**2)[:, None] * d1[2]
    s2 = v[:, None] * d2[0] + u[:, None] * d2[1]
    under = (s1 * s1).sum(1) + (at * s2).sum(1)
    step = np.where(np.abs(under) > 1e-9, (at * s1).sum(1) / np.where(under == 0, 1, under), 0)
    return np.clip(u - step, 0, 1)


def fit(q, t0, t1):
    if len(q) < 3:
        d = (q[-1] - q[0]) / 3
        return [np.array([q[0], q[0] + d, q[-1] - d, q[-1]])]
    steps = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    u = steps / steps[-1]
    for _ in range(6):
        p = solve(q, u, t0, t1)
        error = np.hypot(*(bezier(p, u) - q).T)
        if error.max() < TOLERANCE:
            return [p]
        if error.max() > 6 * TOLERANCE:
            break
        u = closer(p, q, u)
    k = int(np.clip(error.argmax(), 1, len(q) - 2))
    a, b = max(0, k - 3), min(len(q) - 1, k + 3)
    middle = unit(q[a] - q[b])
    return fit(q[: k + 1], t0, middle) + fit(q[k:], -middle, t1)


def tangent(q, back=False):
    r = q[::-1] if back else q
    return unit(r[min(3, len(r) - 1)] - r[0])


def fewer(curves):
    """`curves` is a closed line, as an array of cubic curves of 4 points each."""
    dense = []
    for c in curves:
        length = np.hypot(*np.diff(c, axis=0).T).sum()
        n = max(1, int(np.ceil(length / 1.5)))
        dense.append(bezier(c, np.arange(n) / n))
    q = np.concatenate(dense)
    q = q[np.r_[True, np.hypot(*np.diff(q, axis=0).T) > 1e-6]]
    if len(q) < 6:
        return curves
    # A corner is where the line before and after a point go different ways.
    n = len(q)
    i = np.arange(n)
    ahead = q[(i + 3) % n] - q
    behind = q - q[(i - 3) % n]
    size = np.hypot(*ahead.T) * np.hypot(*behind.T)
    turn = (ahead * behind).sum(1) / np.where(size == 0, 1, size)
    corners = [k for k in i if turn[k] < CORNER and turn[k] == turn[(k + np.arange(-3, 4)) % n].min()]
    smooth = not corners
    if smooth:
        corners = [0]
    out = []
    for k, start in enumerate(corners):
        end = corners[(k + 1) % len(corners)]
        end = end + n if end <= start else end
        part = q[np.arange(start, end + 1) % n]
        t0, t1 = tangent(part), tangent(part, back=True)
        if smooth:
            t0 = unit(q[3 % n] - q[-3 % n])
            t1 = -t0
        out += fit(part, t0, t1)
    return out
