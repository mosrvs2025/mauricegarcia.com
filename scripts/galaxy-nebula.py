"""
Renders the Living Galaxy backdrop (components/GalaxyBackdrop.tsx): public/skins/galaxy-wide.webp and galaxy-tall.webp.

    python3 scripts/galaxy-nebula.py        (needs numpy and Pillow; neither is a project dependency)

Domain-warped noise, so the clouds fold like smoke instead of looking like blurred circles. The seed is fixed: the same
script always gives the same sky. Stars are not baked in; they are a separate CSS layer so they stay sharp at any scale.
"""
import os
import numpy as np
from PIL import Image

VOID, INDIGO, VIOLET = np.array([7, 8, 18.]), np.array([72, 62, 222.]), np.array([139, 107, 255.])
EMERALD, MINT = np.array([24, 132, 116.]), np.array([62, 230, 196.])
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "skins")


def noise(h, w, beta, seed, stretch=1.0):
    """Smooth noise in 0..1 whose detail falls off as 1/f^beta."""
    rng = np.random.default_rng(seed)
    fy, fx = np.fft.fftfreq(h)[:, None] * h / max(h, w), np.fft.rfftfreq(w)[None, :] * w / max(h, w)
    # Streaks run down and to the right, like the reference sky.
    a = np.deg2rad(32)
    u, v = fx * np.cos(a) + fy * np.sin(a), -fx * np.sin(a) + fy * np.cos(a)
    f = np.sqrt((u * stretch) ** 2 + v ** 2) * max(h, w)
    f[0, 0] = 1
    spec = np.fft.rfft2(rng.standard_normal((h, w))) / np.maximum(f, 1.5) ** beta
    n = np.fft.irfft2(spec, (h, w))
    return (np.clip((n - n.mean()) / n.std(), -3, 3) + 3) / 6


def sample(img, dy, dx):
    h, w = img.shape
    y, x = np.mgrid[0:h, 0:w]
    y, x = (y + dy) % h, (x + dx) % w
    y0, x0 = y.astype(int), x.astype(int)
    ty, tx = y - y0, x - x0
    y1, x1 = (y0 + 1) % h, (x0 + 1) % w
    return (img[y0, x0] * (1 - tx) + img[y0, x1] * tx) * (1 - ty) + (img[y1, x0] * (1 - tx) + img[y1, x1] * tx) * ty


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def render(w, h, core, name, seed):
    s = max(w, h)
    wy, wx = noise(h, w, 2.7, seed), noise(h, w, 2.7, seed + 1)
    warp = lambda beta, k, amp: sample(noise(h, w, beta, seed + k, 1.9), (wy - .5) * s * amp, (wx - .5) * s * amp)
    cloud, green, violet, dark = warp(2.1, 2, .5), warp(2.3, 3, .6), warp(2.0, 4, .5), warp(2.1, 5, .5)
    y, x = np.mgrid[0:h, 0:w]
    d = np.sqrt(((x / w - core[0]) * w / s) ** 2 + ((y / h - core[1]) * h / s) ** 2)
    glow = np.exp(-(d / .30) ** 2)
    e = lambda a: a[..., None]
    img = np.zeros((h, w, 3)) + VOID
    density = smooth(cloud, .36, .78) * (.42 + .75 * glow)
    img += e(density * smooth(violet, .38, .72)) * INDIGO * 1.05
    img += e(density * smooth(green, .46, .74)) * EMERALD * 1.25
    # Thin bright rims where the green sheet folds: the glassy edges in the reference.
    rim = np.exp(-((green - .56) / .008) ** 2) * smooth(cloud, .42, .7)
    img += e(rim * (.10 + .34 * glow)) * MINT
    img += e(smooth(violet, .6, .85) * glow) * VIOLET * .55
    img += e(np.exp(-(d / .085) ** 2) * smooth(cloud, .3, .7)) * np.array([196, 190, 240.]) * .55
    img *= e(1 - .72 * smooth(dark, .52, .74))
    img = np.maximum(img, VOID * .8)
    img = 255 * (1 - np.exp(-img / 190))            # soft shoulder, nothing clips
    img += np.random.default_rng(seed).uniform(-1.2, 1.2, (h, w, 1))  # dither, so dark gradients do not band
    path = os.path.join(OUT, name)
    Image.fromarray(np.clip(img, 0, 255).astype("uint8")).save(path, quality=62, method=6)
    print(name, os.path.getsize(path) // 1024, "KB")


render(1800, 1200, (.70, .26), "galaxy-wide.webp", 41)
render(800, 1300, (.66, .20), "galaxy-tall.webp", 47)
