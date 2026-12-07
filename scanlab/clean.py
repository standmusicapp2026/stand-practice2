"""Prototype of the new page cleaning, on the user's real photos (outside the repo).
background division -> light blur (moire) -> Sauvola with a soft edge -> despeckle -> white paper."""
import sys, json, numpy as np, cv2

def warp(img, quad, W=1240):
    q = np.float32(quad); top = np.linalg.norm(q[1] - q[0]); side = np.linalg.norm(q[3] - q[0])
    H = int(round(W * side / top))
    M = cv2.getPerspectiveTransform(q, np.float32([[0, 0], [W, 0], [W, H], [0, H]]))
    return cv2.warpPerspective(img, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)

def clean(bgr, k=0.2, sig=None, soft=0.06, speck=None):
    L = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)
    h, w = L.shape
    # 1. the paper: ink taken away by a closing a little wider than a notehead, then smoothed
    r = max(7, w // 60) | 1
    paper = cv2.morphologyEx(L, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (r, r)))
    paper = cv2.GaussianBlur(paper, (0, 0), r / 2)
    n = np.clip(L / np.maximum(paper, 20), 0, 1.2)          # 1 = paper, 0 = black
    # 2. a light blur against the screen's moire (its stripes are a few pixels apart)
    s = sig if sig is not None else max(0.8, w / 1100)
    nb = cv2.GaussianBlur(n, (0, 0), s)
    # 3. Sauvola: a threshold from the local mean and spread
    win = max(15, w // 40) | 1
    m = cv2.boxFilter(nb, -1, (win, win)); m2 = cv2.boxFilter(nb * nb, -1, (win, win))
    sd = np.sqrt(np.maximum(m2 - m * m, 0))
    R = 0.5
    T = m * (1 + k * (sd / R - 1))
    T = np.minimum(T, 0.82)                                    # never call bright paper ink
    # soft edge: a pixel's worth of grey around the threshold (anti-aliasing)
    o = np.clip((nb - (T - soft)) / (2 * soft), 0, 1)
    ink = o < 0.5
    # 4. despeckle: dark specks smaller than a staccato dot go
    sp = speck if speck is not None else max(6, int((w / 1240) ** 2 * 14))
    num, lab, st, _ = cv2.connectedComponentsWithStats(ink.astype(np.uint8), 8)
    small = st[:, cv2.CC_STAT_AREA] < sp
    small[0] = False
    o[small[lab]] = 1.0
    out = (o * o * (3 - 2 * o) * 255).astype(np.uint8)
    out[out > 235] = 255                                       # pure white paper
    return out

def metrics(g):
    """background std, speck count, non-white share outside the ink."""
    g = g.astype(np.float32)
    inkm = g < 128
    dil = cv2.dilate(inkm.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)
    bg = g[~dil]
    num, lab, st, _ = cv2.connectedComponentsWithStats(inkm.astype(np.uint8), 8)
    specks = int((st[1:, cv2.CC_STAT_AREA] < 8).sum())
    return dict(bg_std=round(float(bg.std()), 2), bg_nonwhite=round(float((bg < 245).mean() * 100), 2), specks=specks)

if __name__ == '__main__':
    src, quad, out = sys.argv[1], json.loads(sys.argv[2]), sys.argv[3]
    img = cv2.imread(src)
    pg = warp(img, quad)
    cv2.imwrite(out.replace('.png', '_raw.png'), pg)
    c = clean(pg)
    cv2.imwrite(out, c)
    print(json.dumps(metrics(c)))

def clean2(bgr, white=0.86, black=None, gamma=1.8, sig=None, speck=None, ink_t=None, lpow=0.8, lmin=0.07, smul=1.0):
    """grey, not hard black and white: paper divided out and pushed to pure white, ink stretched to black
    with its soft edges kept (thin lines stay whole), lone specks made paper."""
    L = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32) if bgr.ndim == 3 else bgr.astype(np.float32)
    h, w = L.shape
    r = max(7, w // 60) | 1
    paper = cv2.morphologyEx(L, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (r, r)))
    paper = cv2.GaussianBlur(paper, (0, 0), r / 2)
    n = np.clip(L / np.maximum(paper, 12), 0, 1.3)
    # how grainy this photo is (a dim room's photo is): measured on the paper, sets the blur and the line
    # between ink and paper
    hp = n - cv2.GaussianBlur(n, (0, 0), 2)
    pmask = n > 0.85
    noise = float(np.median(np.abs(hp[pmask])) * 1.48) if pmask.sum() > 1000 else 0.02
    s = sig if sig is not None else float(np.clip(0.7 + noise * 25, 0.7, 2.2)) * smul
    nb = cv2.GaussianBlur(n, (0, 0), s)
    if ink_t is None:
        sdp = float(np.median(np.abs((nb - cv2.GaussianBlur(nb, (0, 0), 6))[pmask])) * 1.48) if pmask.sum() > 1000 else 0.02
        ink_t = float(np.clip(1 - 6 * sdp - 0.12, 0.7, 0.8))
    # the ink's own darkness: the darkest few hundredths of the page (a dim photo's ink is greyer)
    b = black if black is not None else float(np.clip(np.percentile(nb, 1.5), 0.0, 0.55))
    t = np.clip((nb - b) / max(0.05, white - b), 0, 1)
    out = np.power(t, gamma)
    # lone specks: dark bits too small to be any sign, far from other ink
    ink = (nb < ink_t).astype(np.uint8)
    sp = speck if speck is not None else max(5, int((w / 1240) ** 2 * 12 * (s / 0.7) ** 2))
    num, lab, st, _ = cv2.connectedComponentsWithStats(ink, 8)
    small = st[:, cv2.CC_STAT_AREA] < sp; small[0] = False
    near = cv2.dilate(ink & ~small[lab].astype(np.uint8) if False else (ink * (~small[lab])).astype(np.uint8), np.ones((7, 7), np.uint8))
    lone = small[lab] & (near == 0)
    out[lone] = 1
    ink[lone] = 0          # (and no grey ring left where a speck was)
    # thin lines kept whole: a staff line, a stem, a barline photographed faint (from a screen, from far)
    # is only a pale grey, but it runs on: what stays dark along a long straight stretch is a line
    dk = np.clip(1 - nb, 0, 1)
    # (only what is thin across: darker than just above and below it, for a horizontal line)
    th = max(5, w // 140) | 1
    rh = np.clip(dk - cv2.blur(dk, (1, 3 * th)), 0, 1)
    rv = np.clip(dk - cv2.blur(dk, (3 * th, 1)), 0, 1)
    hl = cv2.morphologyEx(rh, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (max(15, w // 25), 1)))
    vl = cv2.morphologyEx(rv, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (1, max(9, h // 70))))
    ln = np.maximum(hl, vl)
    lmask = ln > lmin
    # (the line made as dark as the ink: its share of the darkness, stretched)
    out = np.where(lmask, np.minimum(out, 1 - np.clip(ln / max(0.15, 1 - ink_t), 0, 1) ** lpow), out)
    ink = ink | lmask.astype(np.uint8)
    # what is neither ink nor next to it is paper: pure white
    halo = cv2.dilate(ink, np.ones((5, 5), np.uint8)).astype(bool)
    out[~halo] = 1
    return (out * 255).astype(np.uint8)

def descreen(n, keep_axes=0.012, thr=4.0, lowr=0.035):
    """the screen's stripes taken away: a screen's pixel grid seen by a camera beats into stripes that repeat
    evenly, which show as sharp peaks in the page's spectrum. Music repeats too, but only up and down
    (staff lines) and across (bars), so peaks off those two axes, and away from the slow changes, are
    the stripes: they are flattened to the level around them."""
    h, w = n.shape
    H, W = cv2.getOptimalDFTSize(h), cv2.getOptimalDFTSize(w)
    pad = np.ones((H, W), np.float32) * float(np.median(n)); pad[:h, :w] = n
    F = np.fft.fftshift(np.fft.fft2(pad - pad.mean()))
    mag = np.log1p(np.abs(F)).astype(np.float32)
    import scipy.ndimage as ndi
    bg = ndi.median_filter(mag, size=15).astype(np.float32)
    yy, xx = np.mgrid[0:H, 0:W]; fy = (yy - H / 2) / H; fx = (xx - W / 2) / W
    rad = np.sqrt(fx * fx + fy * fy)
    axes = (np.abs(fx) < keep_axes) | (np.abs(fy) < keep_axes)
    peak = (mag - bg > np.log(thr)) & ~axes & (rad > lowr)
    peak = cv2.dilate(peak.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) & ~axes
    scale = np.ones_like(mag); scale[peak] = np.exp(bg[peak] - mag[peak])
    G = F * scale
    out = np.real(np.fft.ifft2(np.fft.ifftshift(G))) + pad.mean()
    return out[:h, :w].astype(np.float32), int(peak.sum())
