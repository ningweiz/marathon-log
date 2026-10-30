# -*- coding: utf-8 -*-
"""
把 shots/ 里的 9 张截图拼成一张 3×3 总览图（发朋友圈 / 群里一张就够）

    python tools/stitch-shots.py

输出：shots/overview.png
"""
import json
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, 'shots')

# 布局参数
CELL_H = 620          # 单屏高度
GAP = 26              # 间距
PAD = 40              # 页边距
TITLE_H = 96          # 顶部大标题区
CAP_H = 44            # 每张图下的说明条

INK = (20, 20, 15)
SUB = (139, 139, 130)
PAPER = (244, 244, 241)
ACCENT = (124, 108, 240)


def font(size, bold=False):
    path = 'C:/Windows/Fonts/msyhbd.ttc' if bold else 'C:/Windows/Fonts/msyh.ttc'
    if not os.path.exists(path):
        path = 'C:/Windows/Fonts/msyh.ttc'
    return ImageFont.truetype(path, size)


def main():
    with open(os.path.join(SHOTS, 'manifest.json'), encoding='utf-8') as f:
        manifest = json.load(f)

    screens = manifest['screens']
    n = len(screens)
    cols = 3
    rows = (n + cols - 1) // cols

    # 先算单张缩略图
    thumbs = []
    for s in screens:
        img = Image.open(os.path.join(SHOTS, s['file']))
        w = round(img.width * CELL_H / img.height)
        thumbs.append((img.resize((w, CELL_H), Image.LANCZOS), s['title']))

    cell_w = max(t[0].width for t in thumbs)
    W = PAD * 2 + cols * cell_w + (cols - 1) * GAP
    H = PAD + TITLE_H + rows * (CELL_H + CAP_H + GAP) - GAP + PAD

    canvas = Image.new('RGB', (W, H), PAPER)
    draw = ImageDraw.Draw(canvas)

    # 顶部标题
    draw.text((PAD, PAD - 6), '超能跑 · 界面总览', font=font(44, True), fill=INK)
    draw.text((PAD, PAD + 52),
              '微信小程序 · 马拉松成绩记录 · 9 个核心界面',
              font=font(20), fill=SUB)
    # 标题右侧的橙色小方块，和 App 的视觉语言一致
    draw.rectangle([W - PAD - 18, PAD + 2, W - PAD, PAD + 20], fill=ACCENT)

    for i, (thumb, title) in enumerate(thumbs):
        r, c = divmod(i, cols)
        x = PAD + c * (cell_w + GAP)
        y = PAD + TITLE_H + r * (CELL_H + CAP_H + GAP)

        # 图下加一圈细边，浅色屏不糊底
        canvas.paste(thumb, (x + (cell_w - thumb.width) // 2, y))
        draw.rectangle(
            [x + (cell_w - thumb.width) // 2, y,
             x + (cell_w - thumb.width) // 2 + thumb.width - 1, y + CELL_H - 1],
            outline=(224, 224, 216), width=1)

        draw.text((x + 4, y + CELL_H + 12), title, font=font(20), fill=INK)

    out = os.path.join(SHOTS, 'overview.png')
    canvas.save(out)
    print('✅ 总览图：' + out + '（%dx%d，%d KB）' % (W, H, os.path.getsize(out) // 1024))


if __name__ == '__main__':
    main()
