"""Clean the concept-sheet crops into game-ready sprites.

The supplied PNGs are crops from an illustrated sheet: they carry a faint,
semi-transparent panel behind characters, and an opaque dark panel behind
items/obstacles, plus stray bits of neighbouring artwork (labels, bars).

Steps per sprite:
  1. Mark background candidates: low alpha, or colour close to the border
     colour (sampled around the crop edge).
  2. Flood-fill those candidates from the crop border -> background.
  3. Keep the largest foreground blob (plus big companions) -> drops strays.
  4. Feather the edge, crop to content, pad.
  5. Animation sets are put on one shared canvas with feet on the bottom line.

Run:  python3 tools/clean_assets.py <source_dir> <out_dir>
"""
import sys, os, json
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

SRC, OUT = sys.argv[1], sys.argv[2]

def load(p):
    return np.array(Image.open(os.path.join(SRC, p)).convert("RGBA")).astype(np.float32)

def strip_label_bar(arr):
    """Remove the red caption banner that bleeds into the bottom of some run crops."""
    rgb, a = arr[..., :3], arr[..., 3]
    red = (rgb[..., 0] > 140) & (rgb[..., 1] < 90) & (a > 100)
    h, w = red.shape
    for y in range(int(h * 0.8), h):
        if red[y].mean() > 0.35:
            arr[max(0, y - 1):, :, 3] = np.where(red[max(0, y - 1):] | (a[max(0, y - 1):] < 200), 0, arr[max(0, y - 1):, :, 3])
            arr[y:, :, 3] = 0
            break
    return arr

def clean(arr, alpha_cut=110, color_tol=0.0, keep_ratio=0.12, sat_guard=0.0):
    h, w, _ = arr.shape
    rgb, a = arr[..., :3], arr[..., 3]
    cand = a < alpha_cut
    if color_tol > 0:
        border = np.concatenate([arr[0], arr[-1], arr[:, 0], arr[:, -1]])
        border = border[border[:, 3] > 60][:, :3]
        if len(border):
            # distance to nearest of a few border colour clusters (median + quantiles)
            refs = np.quantile(border, [0.1, 0.3, 0.5, 0.7, 0.9], axis=0)
            d = np.min(np.stack([np.linalg.norm(rgb - r, axis=-1) for r in refs]), axis=0)
            mx, mn = rgb.max(-1), rgb.min(-1)
            sat = (mx - mn) / (mx + 1e-3)
            near = d < color_tol
            if sat_guard > 0:
                near &= sat < sat_guard
            cand |= near
    lab, n = ndimage.label(cand)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge)) | (a < alpha_cut * 0.6)
    fg = ~bg
    fg = ndimage.binary_opening(fg, iterations=1)
    lab, n = ndimage.label(fg)
    if n:
        sizes = ndimage.sum(fg, lab, range(1, n + 1))
        keep = [i + 1 for i, s in enumerate(sizes) if s >= sizes.max() * keep_ratio]
        fg = np.isin(lab, keep)
    fg = ndimage.binary_fill_holes(fg)
    soft = np.array(Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32) / 255
    soft = np.clip((soft - 0.25) / 0.75, 0, 1)
    out = arr.copy()
    out[..., 3] = np.minimum(255, np.maximum(a, 0) * 0 + 255) * soft
    # keep original alpha where it is partially transparent inside the sprite edge
    out[..., 3] = np.where(a > 200, out[..., 3], np.minimum(out[..., 3], a * 1.4))
    return out

def crop(arr, pad=2):
    ys, xs = np.where(arr[..., 3] > 8)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    c = arr[y0:y1, x0:x1]
    return np.pad(c, ((pad, pad), (pad, pad), (0, 0)))

def save(arr, name):
    p = os.path.join(OUT, name)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).save(p, optimize=True)
    return arr.shape[1], arr.shape[0]

def normalize(frames, align="bottom"):
    """Put frames on a shared canvas: feet on the bottom row, body centred."""
    W = max(f.shape[1] for f in frames); H = max(f.shape[0] for f in frames)
    outs = []
    for f in frames:
        c = np.zeros((H, W, 4), np.float32)
        x = (W - f.shape[1]) // 2
        y = H - f.shape[0] if align == "bottom" else (H - f.shape[0]) // 2
        c[y:y + f.shape[0], x:x + f.shape[1]] = f
        outs.append(c)
    return outs

manifest = {}
def put(key, arr, name):
    w, h = save(arr, name); manifest[key] = {"src": "assets/" + name, "w": w, "h": h}

# --- hero -----------------------------------------------------------------
char = dict(alpha_cut=110, color_tol=0)
for n in ["back", "front", "side", "face_happy", "face_smile", "face_surprised"]:
    put("hero_" + n, crop(clean(load(f"hero/{n}.png"), **char)), f"hero/{n}.png")
run = normalize([crop(clean(strip_label_bar(load(f"hero/run_0{i}.png")), **char, keep_ratio=0.3)) for i in range(1, 6)])
for i, f in enumerate(run, 1): put(f"hero_run_{i}", f, f"hero/run_{i}.png")
jump = normalize([crop(clean(load(f"hero/jump_0{i}.png"), **char, keep_ratio=0.3)) for i in range(1, 5)])
for i, f in enumerate(jump, 1): put(f"hero_jump_{i}", f, f"hero/jump_{i}.png")
put("hero_slide", crop(clean(load("hero/slide.png"), alpha_cut=120, keep_ratio=0.3)), "hero/slide.png")

# --- beast ----------------------------------------------------------------
for n in ["back", "front", "side", "three_quarter", "face_angry", "face_neutral"]:
    put("beast_" + n, crop(clean(load(f"beast/{n}.png"), **char)), f"beast/{n}.png")

# --- items (opaque dark panel behind vivid icons) --------------------------
for n in ["coin", "magnet", "shield", "lightning", "boost"]:
    put("item_" + n, crop(clean(load(f"items/{n}.png"), alpha_cut=150, color_tol=70, sat_guard=0.55)), f"items/{n}.png")

# --- obstacles -------------------------------------------------------------
for n in ["barrier", "crates", "train"]:
    put("obs_" + n, crop(clean(load(f"obstacles/{n}.png"), alpha_cut=150, color_tol=45, sat_guard=0.35, keep_ratio=0.08)), f"obstacles/{n}.png")

# --- scenery thumbnails & cover are used as-is (postcards / title art) ----
for n in ["atlas", "city", "gate", "market", "night"]:
    a = load(f"backgrounds/{n}.png"); a[..., 3] = 255
    put("bg_" + n, a, f"backgrounds/{n}.png")
c = load("cover/chase.png"); c[..., 3] = 255
Image.fromarray(c.astype(np.uint8)).convert("RGB").save(os.path.join(OUT, "cover/chase.jpg"), quality=86) if os.makedirs(os.path.join(OUT, "cover"), exist_ok=True) is None else None
manifest["cover"] = {"src": "assets/cover/chase.jpg", "w": c.shape[1], "h": c.shape[0]}

with open(os.path.join(OUT, "manifest.json"), "w") as fh:
    json.dump(manifest, fh, indent=1)
print(json.dumps(manifest, indent=0))
