"""Cuts a flat picture into the layers of a background and traces them.

The `cut.py` of each background uses this. The pictures are 1536x896 px, and
the layers are in the frame of 2048x1152 with a margin that the viewBox hides,
so that no stripe shows along the edges of the frame.
"""
import subprocess, sys, re, os
import cv2, numpy as np
from PIL import Image
from scipy import ndimage as ndi

W, H, PAD = 2048, 1152, 16
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../.."))

# The first argument is the folder with the pictures: `src/` has the approved
# pictures and `gen/` the edits of them. The layers go to `out/` as PNG files.
os.chdir(sys.argv[1])
os.makedirs("out", exist_ok=True)

def load(p):
    return np.array(Image.open(p).convert("RGB"))

def align(im, ref, mask=None):
    """Moves an edited picture onto the picture that it was made from."""
    g = lambda a: cv2.cvtColor(a, cv2.COLOR_RGB2GRAY)
    orb = cv2.SIFT_create(4000)
    k1, d1 = orb.detectAndCompute(g(im), None)
    k2, d2 = orb.detectAndCompute(g(ref), mask)
    m = cv2.BFMatcher().knnMatch(d1, d2, k=2)
    m = [a for a, b in m if a.distance < 0.7 * b.distance]
    p = np.float32([k1[a.queryIdx].pt for a in m]); q = np.float32([k2[a.trainIdx].pt for a in m])
    M, inl = cv2.estimateAffine2D(p, q, ransacReprojThreshold=1.5)
    print("align", len(m), int(inl.sum()), M.round(4).tolist())
    return cv2.warpAffine(im, M, (im.shape[1], im.shape[0]), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)

def poly(points, shape=(896, 1536)):
    m = np.zeros(shape, np.uint8)
    cv2.fillPoly(m, [np.int32(points)], 255)
    return m > 0

def hsv(im):
    return cv2.cvtColor(im, cv2.COLOR_RGB2HSV_FULL).astype(int)

def curve(points, n=1536):
    """y for each x, smooth through the points."""
    from scipy.interpolate import PchipInterpolator
    x, y = zip(*points)
    return PchipInterpolator(x, y, extrapolate=True)(np.arange(n))

def below(c, shape=(896, 1536)):
    return np.arange(shape[0])[:, None] >= c[None, :]

def blob(mask, keep=1, minhole=400):
    """The largest pieces of a mask, with small holes filled."""
    l, n = ndi.label(mask)
    if n:
        s = ndi.sum(mask, l, range(1, n + 1))
        mask = np.isin(l, 1 + np.argsort(s)[::-1][:keep])
    l, n = ndi.label(~mask)
    if n:
        s = ndi.sum(~mask, l, range(1, n + 1))
        mask = mask | np.isin(l, 1 + np.nonzero(s < minhole)[0])
    return mask

def smooth(mask, r=1.5):
    return ndi.gaussian_filter(mask.astype(float), r) > 0.5

def flat(im, sp=10, sr=14):
    """Evens out the soft shading, so that the trace gets few shapes."""
    return cv2.cvtColor(cv2.pyrMeanShiftFiltering(cv2.cvtColor(im, cv2.COLOR_RGB2BGR), sp, sr), cv2.COLOR_BGR2RGB)

def mix(im, color, u):
    return (im * (1 - u) + np.array(color) * u).round().astype(np.uint8)

def down(im, mask, y, fill):
    """Fills everything below y with a color. y can be one height for each column."""
    im, mask = im.copy(), mask.copy()
    b = below(np.broadcast_to(np.asarray(y), (im.shape[1],)))
    im[b] = fill
    return im, mask | b

def edge_line(im, mask, c, color, w=1.4, taper=None):
    """Draws a dark line along the crest curve c."""
    big = cv2.resize(im, None, fx=4, fy=4, interpolation=cv2.INTER_CUBIC)
    x0, x1 = taper or (0, im.shape[1] - 1)
    for x in range(x0, x1):
        cv2.line(big, (x * 4, round(c[x] * 4 + 3)), (x * 4 + 4, round(c[x + 1] * 4 + 3)), color, round(w * 4), cv2.LINE_AA)
    return cv2.resize(big, (im.shape[1], im.shape[0]), interpolation=cv2.INTER_AREA)

def frame(im, mask, dy=42, scale=W / 1536):
    """The layer in the frame, with PAD pixels more on each side."""
    M = np.float32([[scale, 0, PAD + scale / 2 - .5], [0, scale, PAD - dy + scale / 2 - .5]])
    size = (W + 2 * PAD, H + 2 * PAD)
    rgb = cv2.warpAffine(im, M, size, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    a = cv2.warpAffine((mask * 255).astype(np.uint8), M, size, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    a = cv2.GaussianBlur(a, (0, 0), 1.2) > 127
    rgb = np.where(a[..., None], rgb, 0)
    return np.dstack([rgb, a * 255]).astype(np.uint8)

def save(layer, png):
    Image.fromarray(layer).save(png); print(png)


def patch(src, edit, region, feather=6):
    """Takes the edited picture only inside the region, so that the rest stays as it was."""
    a = ndi.gaussian_filter(region.astype(float), feather, mode="nearest")[..., None]
    return (src * (1 - a) + edit * a).round().astype(np.uint8)

def tidy(mask, n=2, keep=1):
    p = np.pad(mask, 12, mode="edge")
    p = ndi.binary_opening(ndi.binary_closing(p, iterations=n, border_value=0), iterations=n, border_value=1)
    return smooth(blob(p, keep))[12:-12, 12:-12]

def quantize(layer, n=28, power=0.45, smooth_r=0.8, seed=1, extra=()):
    """Gives every pixel one of n colors picked from the layer. Rare colors count
    for more than their area, so that a small roof keeps its own color."""
    rgb = layer[..., :3]; a = layer[..., 3] > 0
    lab = cv2.cvtColor(rgb.astype(np.float32) / 255, cv2.COLOR_RGB2LAB)
    # Pick from the pixels inside flat areas, not from the soft edges between them.
    g = np.sqrt(sum(cv2.Sobel(lab[..., i], cv2.CV_32F, 1, 0) ** 2 + cv2.Sobel(lab[..., i], cv2.CV_32F, 0, 1) ** 2 for i in range(3)))
    v = lab[a & (g < 14)]
    q, inv, cnt = np.unique((v / 3).round().astype(int), axis=0, return_inverse=True, return_counts=True)
    pts = np.stack([np.bincount(inv.ravel(), v[:, i]) / cnt for i in range(3)], 1)
    w = cnt ** power; w[cnt < 6] = 0
    keep = w > 0; pts, w = pts[keep], w[keep]
    rng = np.random.default_rng(seed)
    c = [pts[np.argmax(w)]]
    for _ in range(n - 1):  # the farthest points first, weighted
        d = np.min([((pts - x) ** 2).sum(1) for x in c], 0)
        c.append(pts[np.argmax(d * w)])
    c = np.array(c)
    for _ in range(40):
        l = np.argmin(((pts[:, None] - c[None]) ** 2).sum(2), 1)
        c = np.array([np.average(pts[l == i], 0, w[l == i]) if (l == i).any() else c[i] for i in range(len(c))])
    if extra:  # small things whose color the picking misses
        e = np.float32([[int(x[i:i + 2], 16) / 255 for i in (1, 3, 5)] for x in extra])[None]
        c = np.vstack([c, cv2.cvtColor(e, cv2.COLOR_RGB2LAB)[0]])
    # The label with the most weight around each pixel, which smooths the edges.
    best = np.full(a.shape, -1.0, np.float32); lab_i = np.zeros(a.shape, np.uint8)
    d = np.stack([((lab - x) ** 2).sum(2) for x in c.astype(np.float32)])
    near = d.argmin(0)
    for i in range(len(c)):
        s = cv2.GaussianBlur(((near == i) & a).astype(np.float32), (0, 0), smooth_r)
        m = s > best; best[m] = s[m]; lab_i[m] = i
    pal = (cv2.cvtColor(c[None].astype(np.float32), cv2.COLOR_LAB2RGB)[0] * 255).round().clip(0, 255).astype(np.uint8)
    out = pal[lab_i]; out[~a] = (255, 0, 255)  # the key color of what is see-through
    return out, ["#%02x%02x%02x" % tuple(p) for p in pal] + (["#ff00ff"] if (~a).any() else [])

def cut_holes(paths):
    """The trace stacks its shapes, so what is see-through is a magenta shape on
    top of others. Cuts it out of each shape under it, and removes it."""
    import svgpathtools as sp
    def magenta(c):
        c = c[1:]; c = c if len(c) == 6 else "".join(x + x for x in c)
        r, g, b = (int(c[i:i + 2], 16) for i in (0, 2, 4))
        return r > 200 and g < 60 and b > 200
    key = [i for i, p in enumerate(paths) if magenta(p[1])]
    geo = {}
    def poly_of(i):
        if i not in geo:
            P = sp.parse_path(paths[i][0]); geo[i] = []
            for sub in P.continuous_subpaths():
                geo[i].append(np.array([s.point(t) for s in sub for t in (0, .25, .5, .75)]))
        return geo[i]
    def inside(z, polys):
        n = 0
        for q in polys:
            n += cv2.pointPolygonTest(np.float32(np.c_[q.real, q.imag]), (float(z.real), float(z.imag)), False) >= 0
        return n % 2 == 1
    for k in key:
        subs = sp.parse_path(paths[k][0]).continuous_subpaths()
        m = np.zeros((2500, 4400), np.uint8); pts = poly_of(k)
        cv2.fillPoly(m, [np.int32(np.c_[r.real, r.imag].round()) + 20 for r in pts], 1)
        n, l = cv2.connectedComponents(m)
        for c in range(1, n):  # one path can have several regions
            one = l == c
            near = ndi.binary_dilation(one, iterations=3)
            own = [s for s, r in zip(subs, pts) if near[np.int32(r.imag.round()) + 20, np.int32(r.real.round()) + 20].mean() > .9]
            d = " ".join(s.d() + ("Z" if not s.d().rstrip().upper().endswith("Z") else "") for s in own)
            dt = cv2.distanceTransform(one.astype(np.uint8), cv2.DIST_L2, 5); y, x = np.unravel_index(dt.argmax(), dt.shape)
            z = complex(x - 20 + .37, y - 20 + .41)
            for i in range(k):
                if i not in key and inside(z, poly_of(i)): paths[i][0] += " " + d; geo.pop(i, None); paths[i][2] = True
    return [p for i, p in enumerate(paths) if i not in key]

def trace(png, svg, colors=28, speckle=12, simplify=1.5, smooth_r=1.4, power=0.45, up=2, extra=()):
    """Quantizes, traces at twice the size for smooth edges, and moves the pad outside the frame."""
    layer = np.array(Image.open(png))
    big = cv2.resize(layer, None, fx=up, fy=up, interpolation=cv2.INTER_CUBIC)
    big[..., 3] = np.where(cv2.GaussianBlur(big[..., 3], (0, 0), 1.5) > 127, 255, 0)
    q, pal = quantize(big, colors, power, smooth_r, extra=extra)
    tmp = svg + ".tmp"
    Image.fromarray(q).save(tmp + ".png")
    env = dict(os.environ, MISE_ENV="art"); lc = ["mise", "-C", REPO, "exec", "--", "linocut"]
    subprocess.run(lc + ["trace", os.path.abspath(tmp + ".png"), os.path.abspath(tmp + ".svg"), "--speckle", str(speckle), "--simplify", str(simplify), "--palette", ",".join(pal)], env=env, check=True, capture_output=True)
    t = open(tmp + ".svg").read()
    vb = re.search(r'viewBox="0 0 ([\d.]+)', t)
    k = (W + 2 * PAD) / float(vb.group(1)) if vb else 1 / up
    paths = []
    for e in re.findall(r"<path[^>]*>", t):
        at = dict(re.findall(r'([\w-]+)="([^"]*)"', e))
        d = at["d"]
        paths.append([d, at.get("fill", "#000000"), False])
    paths = cut_holes(paths)
    inner = "".join(f'<path fill="{f}"' + (' fill-rule="evenodd"' if h else "") + f' d="{d}"/>' for d, f, h in paths)
    open(svg, "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><g transform="matrix({k} 0 0 {k} {-PAD} {-PAD})">{inner}</g></svg>\n')
    os.remove(tmp + ".png"); os.remove(tmp + ".svg")
    subprocess.run(lc + ["minify", os.path.abspath(svg)], env=env, check=True, capture_output=True)
    t = open(svg).read()
    print(svg, t.count("<path"), "paths", len(t) // 1000, "kB", "transform" in t, set(re.findall(r'fill="([^"]*)"', t)).__len__(), "colors", flush=True)

def install(name, **layers):
    from concurrent.futures import ThreadPoolExecutor
    d = f"{REPO}/assets/packs/fantasy/backgrounds/{name}"; os.makedirs(d, exist_ok=True)
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(lambda i: trace(f"out/{name}-{i[0]}.png", f"{d}/{i[0]}.svg", **i[1]), layers.items()))

def hide(im, mask, color):
    """Paints over what the front layer covers anyway, so that it isn't traced twice."""
    im = im.copy(); im[ndi.binary_erosion(mask, iterations=4, border_value=1)] = color
    return im

def shades(im, grass, horizon, dark=(0.93, 0.94, 0.9), seed=3):
    """Gives a plain meadow a few large, calm patches in a second tone, flatter
    and smaller toward the horizon."""
    h, w = grass.shape
    rng = np.random.default_rng(seed)
    # Noise on the ground plane, seen from the side: far rows are squeezed.
    noise = ndi.gaussian_filter(rng.standard_normal((400, 700)), (7, 9))
    y, x = np.mgrid[0:h, 0:w].astype(float)
    depth = np.clip((y - horizon) / (h - horizon), 0.05, 1)
    v = ndi.map_coordinates(noise, [40 / depth % 400, 350 + (x - w / 2) / depth / 9], order=1, mode="wrap")
    patch_ = v > np.quantile(v[grass], 0.68)
    return patch(im, im * np.array(dark), smooth(patch_ & grass, 2), 0.8)

def tufts(svg, grass, horizon, color, n=40, seed=5):
    """Adds small tufts of grass to a traced ground, larger toward the front."""
    rng = np.random.default_rng(seed)
    h, w = grass.shape
    room = ndi.binary_erosion(grass, iterations=14)
    d, spots = "", []
    while len(spots) < n:
        x, y = rng.uniform(10, w - 10), horizon + (h - horizon) * rng.uniform(0.12, 1) ** 0.9
        depth = (y - horizon) / (h - horizon)
        if y > h - 8 or not room[int(y), int(x)]: continue
        if any(abs(x - a) < 90 * depth + 25 and abs(y - b) < 30 for a, b in spots): continue
        spots.append((x, y))
        X, Y, k = x * W / w, y * W / w - 42, 34 * depth
        for i in range(rng.integers(3, 6)):
            foot = X + k * rng.uniform(-0.7, 0.7)
            top = foot + (foot - X) * 0.7 + k * rng.uniform(-0.2, 0.2)
            tall = Y - k * rng.uniform(0.6, 1.1)
            d += f"M{foot - k * .09:.1f} {Y:.1f}Q{foot:.1f} {(Y + tall) / 2:.1f} {top:.1f} {tall:.1f}Q{foot + k * .12:.1f} {(Y + tall) / 2:.1f} {foot + k * .09:.1f} {Y:.1f}z"
    t = open(svg).read().replace("</svg>", f'<path fill="{color}" d="{d}"/></svg>')
    open(svg, "w").write(t)
