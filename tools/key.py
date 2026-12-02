# 초록 배경 지우기: 가장자리에서 이어진 초록 영역만 투명하게 하고 테두리를 부드럽게 다듬는다.
# 사용법: python3 tools/key.py 입력폴더 출력폴더 [id ...]
import sys, os
import numpy as np
from PIL import Image, ImageFilter
from collections import deque
src, dst = sys.argv[1], sys.argv[2]
ids = sys.argv[3:]
os.makedirs(dst, exist_ok=True)
for f in sorted(os.listdir(src)):
    if not f.endswith('.png'): continue
    if ids and f[:-4] not in ids: continue
    im = Image.open(os.path.join(src, f)).convert('RGB')
    a = np.asarray(im).astype(np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    greenness = g - np.maximum(r, b)          # 초록이 얼마나 튀는지
    bg = greenness > 60                        # 확실한 배경 후보
    # 가장자리에서 이어진 배경만 남김 (물체 안쪽 초록은 보존)
    h, w = bg.shape
    seen = np.zeros_like(bg)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if bg[y, x] and not seen[y, x]: seen[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if bg[y, x] and not seen[y, x]: seen[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1,0),(-1,0),(0,1),(0,-1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and bg[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True; q.append((ny, nx))
    alpha = np.where(seen, 0, 255).astype(np.uint8)
    # 경계: 반쯤 초록인 픽셀은 부분 투명 + 초록기 빼기
    edge = (~seen) & (greenness > 15)
    near = np.asarray(Image.fromarray(np.where(seen, 255, 0).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
    soft = edge & near
    alpha[soft] = np.clip(255 - (greenness[soft] - 15) * 4, 0, 255).astype(np.uint8)
    out = a.copy()
    spill = (~seen) & (greenness > 0)
    out[..., 1][spill] = np.maximum(r, b)[spill]   # 초록 번짐 제거
    alpha_img = Image.fromarray(alpha).filter(ImageFilter.GaussianBlur(0.8))
    res = Image.fromarray(out.clip(0, 255).astype(np.uint8)).convert('RGBA')
    res.putalpha(alpha_img)
    bbox = res.getbbox()
    if bbox:
        pad = 8
        res = res.crop((max(0, bbox[0]-pad), max(0, bbox[1]-pad), min(w, bbox[2]+pad), min(h, bbox[3]+pad)))
    res.thumbnail((720, 720))
    res.save(os.path.join(dst, f[:-4] + '.webp'), 'WEBP', quality=82, method=6)
    print('완료', f[:-4], res.size)
