import json
import math
import subprocess
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parents[2]
VIDEO_DIR = ROOT / "scripts" / "video"
CAP_DIR = VIDEO_DIR / "assets_captured"
ART_DIR = ROOT / "美术设定"
RIVAL_DIR = ART_DIR / "宿敌设定"
AUDIO_DIR = VIDEO_DIR / "audio_out"
REL_DIR = ROOT / "releases" / "v2.0.0"
REL_DIR.mkdir(parents=True, exist_ok=True)

OUT_MP4 = REL_DIR / "青春全垒打_棒球学院物语_v2.0_B站介绍视频_1080p.mp4"
OUT_COVER = REL_DIR / "B站封面_16x9.png"
OUT_INFO = REL_DIR / "B站投稿信息.txt"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

W, H = 1920, 1080
FPS = 30

FONT_BOLD = r"C:\Windows\Fonts\msyhbd.ttc"
FONT_REG = r"C:\Windows\Fonts\msyh.ttc"


def load_font(path: str, size: int) -> ImageFont.FreeTypeFont:
    try:
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.load_default()


F_SUB = load_font(FONT_BOLD, 38)
F_ACT = load_font(FONT_BOLD, 24)
F_TAG = load_font(FONT_BOLD, 24)
F_HERO = load_font(FONT_BOLD, 84)
F_HERO_SUB = load_font(FONT_BOLD, 38)
F_CARD_TITLE = load_font(FONT_BOLD, 56)
F_CARD_BODY = load_font(FONT_BOLD, 32)
F_SMALL = load_font(FONT_REG, 24)


def fit_cover(img: Image.Image, tw: int = W, th: int = H) -> Image.Image:
    """Resize and center-crop image to exactly (tw, th)."""
    img = img.convert("RGB")
    iw, ih = img.size
    scale = max(tw / iw, th / ih)
    nw, nh = int(round(iw * scale)), int(round(ih * scale))
    res = img.resize((nw, nh), Image.Resampling.LANCZOS)
    x0 = (nw - tw) // 2
    y0 = (nh - th) // 2
    return res.crop((x0, y0, x0 + tw, y0 + th))


def fit_contain_on_blur(img: Image.Image, tw: int = W, th: int = H, margin: int = 44) -> Image.Image:
    """Place a portrait/poster image centered over its blurred, darkened full-bleed background."""
    img = img.convert("RGB")
    bg = fit_cover(img, tw, th).filter(ImageFilter.GaussianBlur(radius=22))
    bg = ImageEnhance.Brightness(bg).enhance(0.42)
    iw, ih = img.size
    max_w, max_h = tw - margin * 2, th - margin * 2 - 90
    scale = min(max_w / iw, max_h / ih)
    nw, nh = int(round(iw * scale)), int(round(ih * scale))
    fg = img.resize((nw, nh), Image.Resampling.LANCZOS)
    x0 = (tw - nw) // 2
    y0 = (th - nh - 50) // 2
    # Subtle drop border
    draw = ImageDraw.Draw(bg)
    draw.rounded_rectangle([x0 - 6, y0 - 6, x0 + nw + 6, y0 + nh + 6], radius=14, fill=(250, 204, 21))
    bg.paste(fg, (x0, y0))
    return bg


def load_img(path: Path, contain: bool = False) -> Image.Image:
    if path.exists():
        im = Image.open(path)
        return fit_contain_on_blur(im) if contain else fit_cover(im)
    # Fallback dark navy gradient
    fb = Image.new("RGB", (W, H), (15, 23, 42))
    return fb


def draw_text_outlined(draw: ImageDraw.ImageDraw, xy, text: str, font, fill=(255, 255, 255), stroke_fill=(15, 23, 42), stroke_width: int = 4, anchor=None):
    draw.text(xy, text, font=font, fill=fill, stroke_width=stroke_width, stroke_fill=stroke_fill, anchor=anchor)


def build_rivals_quad_slide() -> Image.Image:
    """Dramatic 4-column anime VS showcase of the 4 Lifelong Rivals."""
    canvas = Image.new("RGB", (W, H), (10, 16, 30))
    rivals = [
        ("r01_amagi.png", "沈凌云", "北京燕园附中 · 161km 豪速球王牌", (56, 189, 248)),
        ("r02_shiratori.png", "顾清寒", "南京金陵实验 · 精密魔球左投", (167, 139, 250)),
        ("r03_kurosawa.png", "秦烈阳", "广州岭南执信 · 全垒打重炮四番", (248, 113, 113)),
        ("r04_mikage.png", "谢知行", "成都蓉城七中 · 数据智将捕手", (250, 204, 21)),
    ]
    col_w = W // 4
    draw = ImageDraw.Draw(canvas, "RGBA")
    for idx, (fname, name, role, accent) in enumerate(rivals):
        p = RIVAL_DIR / fname
        if p.exists():
            im = fit_cover(Image.open(p), col_w - 8, H - 140)
            canvas.paste(im, (idx * col_w + 4, 70))
        # Bottom gradient bar per column
        draw.rectangle([idx * col_w + 4, H - 270, (idx + 1) * col_w - 4, H - 70], fill=(10, 16, 30, 210))
        draw.rectangle([idx * col_w + 4, H - 270, (idx + 1) * col_w - 4, H - 264], fill=(*accent, 255))
        draw_text_outlined(draw, (idx * col_w + col_w // 2, H - 225), name, load_font(FONT_BOLD, 42), fill=(255, 255, 255), stroke_width=4, anchor="mm")
        draw_text_outlined(draw, (idx * col_w + col_w // 2, H - 170), role, load_font(FONT_BOLD, 22), fill=accent, stroke_width=3, anchor="mm")
    # Header banner
    draw.rectangle([0, 0, W, 74], fill=(10, 16, 30, 235))
    draw_text_outlined(draw, (W // 2, 37), "★ 四大「一生之敌」· 贯穿三年的宿命对决 ★", load_font(FONT_BOLD, 34), fill=(253, 224, 71), stroke_width=4, anchor="mm")
    return canvas


def build_platform_slide() -> Image.Image:
    """Act 7 multi-platform showcase card over blurred title art."""
    base = load_img(CAP_DIR / "01_title.png")
    bg = ImageEnhance.Brightness(base.filter(ImageFilter.GaussianBlur(14))).enhance(0.45)
    draw = ImageDraw.Draw(bg, "RGBA")
    draw_text_outlined(draw, (W // 2, 165), "全平台畅玩 · 多周目继承", F_HERO, fill=(254, 240, 138), stroke_width=6, anchor="mm")
    draw_text_outlined(draw, (W // 2, 245), "《青春全垒打：棒球学院物语》v2.0.0", F_HERO_SUB, fill=(255, 255, 255), stroke_width=4, anchor="mm")

    cards = [
        ("Windows 单文件", "5.5MB EXE 双击秒开", "无需安装 · 离线畅玩", (59, 130, 246)),
        ("网页版 Web", "浏览器直开", "PC / 平板自适应横屏", (16, 185, 129)),
        ("Android APK", "原生打包安装包", "随时随地打一局甲子园", (245, 158, 11)),
        ("iOS IPA", "GitHub 云端构建", "多周目继承 · 荣誉殿堂", (236, 72, 153)),
    ]
    cw, ch = 390, 320
    gap = 40
    start_x = (W - (cw * 4 + gap * 3)) // 2
    y0 = 340
    for i, (t1, t2, t3, col) in enumerate(cards):
        x0 = start_x + i * (cw + gap)
        draw.rounded_rectangle([x0, y0, x0 + cw, y0 + ch], radius=22, fill=(15, 23, 42, 225), outline=(*col, 255), width=4)
        draw.rounded_rectangle([x0, y0, x0 + cw, y0 + 78], radius=22, fill=(*col, 230))
        draw_text_outlined(draw, (x0 + cw // 2, y0 + 39), t1, load_font(FONT_BOLD, 34), fill=(255, 255, 255), stroke_width=3, anchor="mm")
        draw_text_outlined(draw, (x0 + cw // 2, y0 + 165), t2, load_font(FONT_BOLD, 30), fill=(254, 240, 138), stroke_width=3, anchor="mm")
        draw_text_outlined(draw, (x0 + cw // 2, y0 + 235), t3, load_font(FONT_REG, 24), fill=(226, 232, 240), stroke_width=2, anchor="mm")
    return bg


def build_outro_slide() -> Image.Image:
    """Act 7 sunset finale + Bilibili 一键三连 CTA."""
    base = load_img(CAP_DIR / "01_title.png")
    # Warm golden sunset tint
    sunset = Image.new("RGB", (W, H), (255, 145, 65))
    bg = Image.blend(base, sunset, 0.28)
    bg = ImageEnhance.Brightness(bg).enhance(0.62)
    draw = ImageDraw.Draw(bg, "RGBA")
    draw.rounded_rectangle([260, 180, W - 260, 790], radius=32, fill=(15, 23, 42, 210), outline=(250, 204, 21, 255), width=5)
    draw_text_outlined(draw, (W // 2, 295), "青春全垒打：棒球学院物语", F_HERO, fill=(254, 240, 138), stroke_width=6, anchor="mm")
    draw_text_outlined(draw, (W // 2, 390), "把高中三年的青春，轰向甲子园的天空！", F_HERO_SUB, fill=(255, 255, 255), stroke_width=4, anchor="mm")
    # Bilibili Triple CTA pills
    ctas = [
        ("▲ 点赞支持", (251, 114, 153)),
        ("● 投币加油", (59, 130, 246)),
        ("★ 收藏追更", (245, 158, 11)),
    ]
    pw, ph, gap = 340, 96, 48
    sx = (W - (pw * 3 + gap * 2)) // 2
    for i, (lbl, col) in enumerate(ctas):
        x = sx + i * (pw + gap)
        draw.rounded_rectangle([x, 490, x + pw, 490 + ph], radius=48, fill=(*col, 245), outline=(255, 255, 255, 255), width=4)
        draw_text_outlined(draw, (x + pw // 2, 490 + ph // 2), lbl, load_font(FONT_BOLD, 38), fill=(255, 255, 255), stroke_width=3, anchor="mm")
    draw_text_outlined(draw, (W // 2, 680), "◆ 评论区告诉我：下个版本你最想加什么新玩法或新球种？", load_font(FONT_BOLD, 32), fill=(186, 230, 253), stroke_width=3, anchor="mm")
    return bg


def generate_bilibili_cover():
    """Generate 1920x1080 high-CTR Bilibili cover PNG."""
    canvas = Image.new("RGB", (W, H), (15, 23, 42))
    # Left 2/3: Title anime baseball campus
    left_img = load_img(CAP_DIR / "01_title.png")
    canvas.paste(left_img, (0, 0))

    # Right 1/3: Dramatic diagonal split with Amagi Rin & Kurosawa Homura
    r1 = fit_cover(Image.open(RIVAL_DIR / "r01_amagi.png"), 660, 560)
    r3 = fit_cover(Image.open(RIVAL_DIR / "r03_kurosawa.png"), 660, 560)
    right_panel = Image.new("RGB", (660, H), (15, 23, 42))
    right_panel.paste(r1, (0, 0))
    right_panel.paste(r3, (0, 520))

    # Diagonal mask for right panel
    mask = Image.new("L", (W, H), 0)
    md = ImageDraw.Draw(mask)
    md.polygon([(1340, 0), (W, 0), (W, H), (1220, H)], fill=255)
    right_full = Image.new("RGB", (W, H), (0, 0, 0))
    right_full.paste(right_panel, (W - 660, 0))
    canvas.paste(right_full, (0, 0), mask)

    draw = ImageDraw.Draw(canvas, "RGBA")
    # Diagonal gold lightning divider
    draw.line([(1340, 0), (1220, H)], fill=(250, 204, 21, 255), width=14)
    # Dark scrim on bottom-left for ultra-readable Bilibili cover text
    draw.rectangle([0, 620, 1280, H], fill=(10, 16, 32, 185))
    draw.line([(0, 620), (1280, 620)], fill=(250, 204, 21, 255), width=6)

    # Top-left badge
    draw.rounded_rectangle([48, 44, 620, 122], radius=16, fill=(220, 38, 38, 240), outline=(254, 240, 138, 255), width=4)
    draw_text_outlined(draw, (334, 83), "v2.0 中国名校版 · Win / 安卓 / iOS", load_font(FONT_BOLD, 32), fill=(255, 255, 255), stroke_width=3, anchor="mm")

    # Main giant high-contrast title
    draw_text_outlined(draw, (64, 665), "开罗风 × 热血甲子园", load_font(FONT_BOLD, 112), fill=(254, 240, 138), stroke_fill=(15, 23, 42), stroke_width=10)
    draw_text_outlined(draw, (68, 818), "32强全国赛 · 搜打撤合宿 · 四大一生之敌", load_font(FONT_BOLD, 54), fill=(255, 255, 255), stroke_fill=(15, 23, 42), stroke_width=7)
    draw_text_outlined(draw, (68, 920), "《青春全垒打：棒球学院物语》3分钟全要素实机展示", load_font(FONT_BOLD, 38), fill=(125, 211, 252), stroke_fill=(15, 23, 42), stroke_width=5)

    canvas.save(OUT_COVER, "PNG", optimize=True)
    print(f"[cover] Saved Bilibili cover: {OUT_COVER}")


def fmt_ts(sec: float) -> str:
    s = int(round(sec))
    return f"{s // 60:02d}:{s % 60:02d}"


def write_upload_info(acts_meta):
    ts_lines = "\n".join(f"{fmt_ts(a['start'])} {a['title']}" for a in acts_meta)
    info = f"""============================================================
《青春全垒打：棒球学院物语》v1.9.0 B 站投稿信息（直接复制）
============================================================

【推荐标题（3选1）】
1. （推荐）花了一周做出来的开罗风棒球学院！32强甲子园+搜打撤合宿+一生之敌，全平台免费玩！
2. 当开罗校园经营遇上热血甲子园！36名日漫球员+五星叠星+161km豪速球，3分钟带你看完！
3. 一个人肝出高中棒球模拟经营游戏：9月入学、四大32强赛会、一生之敌，把青春轰出全垒打！

【分区推荐】
游戏 -> 单机游戏 / 独立游戏

【推荐标签】
独立游戏, 开罗游戏, 棒球, 甲子园, 模拟经营, 游戏开发, 像素游戏, 青春全垒打, 搜打撤, 热血少年漫

【视频简介】
如果把开罗式的 2.5D 校园模拟经营，和《钻石王牌》《棒球大联盟》那种热血甲子园结合起来，会是什么体验？
这期视频用 3 分钟，带你完整看一遍《青春全垒打：棒球学院物语》v1.9.0 的全部核心玩法！

⏱️ 视频时间轴：
{ts_lines}

如果喜欢这个项目，欢迎点赞、投币、收藏一键三连！评论区说说下个版本你最想加什么玩法或球种~
"""
    OUT_INFO.write_text(info, encoding="utf-8")
    print(f"[info] Saved Bilibili upload metadata: {OUT_INFO}")


def ken_burns_frame(img: Image.Image, progress: float, mode: str) -> Image.Image:
    """Apply smooth sub-pixel Ken Burns zoom/pan to a 1920x1080 image."""
    if mode == "static":
        return img.copy()
    if mode == "zoom_in":
        scale = 1.0 + 0.08 * progress
        cx, cy = 0.5, 0.5
    elif mode == "zoom_out":
        scale = 1.08 - 0.08 * progress
        cx, cy = 0.5, 0.5
    elif mode == "pan_right":
        scale = 1.08
        cx = 0.46 + 0.08 * progress
        cy = 0.5
    elif mode == "pan_left":
        scale = 1.08
        cx = 0.54 - 0.08 * progress
        cy = 0.5
    elif mode == "pan_up":
        scale = 1.08
        cx = 0.5
        cy = 0.54 - 0.08 * progress
    else:
        scale = 1.0 + 0.05 * progress
        cx, cy = 0.5, 0.5

    cw = W / scale
    ch = H / scale
    x0 = max(0.0, min(W - cw, cx * W - cw / 2.0))
    y0 = max(0.0, min(H - ch, cy * H - ch / 2.0))
    cropped = img.crop((x0, y0, x0 + cw, y0 + ch))
    return cropped.resize((W, H), Image.Resampling.BILINEAR)


def wrap_chinese(text: str, max_chars: int = 34):
    if len(text) <= max_chars:
        return [text]
    # Split cleanly near punctuation or midpoint
    mid = len(text) // 2
    best = mid
    for offset in range(0, 12):
        for cand in (mid - offset, mid + offset):
            if 0 < cand < len(text) and text[cand - 1] in "，。！？、—：； ）】》":
                best = cand
                return [text[:best].strip(), text[best:].strip()]
    return [text[:best].strip(), text[best:].strip()]


def crop_modal_focus(path: Path) -> Image.Image:
    """Slightly zoom into centered in-game modal so the 6x5 Extraction Camp grid fills 1080p crisply."""
    im = Image.open(path).convert("RGB")
    # Crop centered 72% region around the Extraction Camp modal and scale to 1920x1080
    cw, ch = int(W * 0.72), int(H * 0.72)
    x0 = (W - cw) // 2
    y0 = (H - ch) // 2 + 12
    return im.crop((x0, y0, x0 + cw, y0 + ch)).resize((W, H), Image.Resampling.LANCZOS)


def split_act(a_start: float, a_end: float, weights):
    total_w = sum(weights)
    spans = []
    cur = a_start
    for idx, w in enumerate(weights):
        nxt = a_end if idx == len(weights) - 1 else cur + (a_end - a_start) * (w / total_w)
        spans.append((cur, nxt))
        cur = nxt
    return spans


def build_shots(acts_meta):
    """Define the visual storyboard dynamically aligned to exact natural voiceover act bounds."""
    am = {a["act"]: (a["start"], a["end"]) for a in acts_meta}
    camp_start_img = crop_modal_focus(CAP_DIR / "13_camp_extraction.png")
    camp_grid_img = crop_modal_focus(CAP_DIR / "13b_camp_grid.png")

    s1 = split_act(*am[1], [0.30, 0.34, 0.36])
    s2 = split_act(*am[2], [0.32, 0.36, 0.32])
    s3 = split_act(*am[3], [0.28, 0.26, 0.24, 0.22])
    s4 = split_act(*am[4], [0.20, 0.20, 0.14, 0.21, 0.25])  # Dedicated 2 shots for REAL 搜打撤合宿!
    s5 = split_act(*am[5], [0.50, 0.27, 0.23])
    s6 = split_act(*am[6], [0.24, 0.26, 0.24, 0.26])
    s7 = split_act(*am[7], [0.48, 0.52])

    shots_spec = [
        # Act 1
        (*s1[0], load_img(CAP_DIR / "03_campus_main.png"), "zoom_in", "ACT 01 · 黄金开场", "开罗风 2.5D 校园 × 热血甲子园"),
        (*s1[1], load_img(CAP_DIR / "12b_tournament_bracket.png"), "zoom_in", "ACT 01 · 黄金开场", "全垒打演出 · 161km/h 豪速球"),
        (*s1[2], load_img(CAP_DIR / "01_title.png"), "zoom_out", "ACT 01 · 黄金开场", "《青春全垒打：棒球学院物语》v2.0"),

        # Act 2
        (*s2[0], load_img(CAP_DIR / "02_create_protagonist.png"), "zoom_in", "ACT 02 · 上海申江中学启程", "9月新生入学 · 高一至高三36个月"),
        (*s2[1], load_img(ART_DIR / "36名球员原画总览.jpg", contain=True), "pan_right", "ACT 02 · 日漫原画群像", "36幅统一热血少年漫独立原画"),
        (*s2[2], load_img(CAP_DIR / "06_manager_modal.png"), "zoom_in", "ACT 02 · 三位专属经理", "林小夏 · 苏知秋 · 白书瑶 + 期末考红线"),

        # Act 3
        (*s3[0], load_img(CAP_DIR / "03b_campus_closeup.png"), "pan_left", "ACT 03 · 2.5D 校园箱庭", "28种等距像素设施 · Q版A*自由漫步"),
        (*s3[1], load_img(CAP_DIR / "04_build_synergy.png"), "zoom_in", "ACT 03 · 相性建筑联动", "相性建筑金色置顶高亮 · 蓝图连线"),
        (*s3[2], load_img(CAP_DIR / "05_management_sponsors.png"), "zoom_out", "ACT 03 · 赞助商体系", "12家分级赞助商（T1–T4）签约增收"),
        (*s3[3], load_img(CAP_DIR / "05b_management_events.png"), "zoom_in", "ACT 03 · 校园社团活动", "8种校园社团活动 · 打造全国豪门"),

        # Act 4 (REAL 6x5 Extraction Camp screenshots!)
        (*s4[0], load_img(CAP_DIR / "07_roster_main.png"), "zoom_in", "ACT 04 · v1.9 深度养成", "品质成长点 · 14种料理 R→SR→SSR觉醒"),
        (*s4[1], load_img(CAP_DIR / "07e_roster_train.png"), "pan_right", "ACT 04 · 叠星与球种库", "特技/装备★5叠星 · 8种变化球 · 3阶突破"),
        (*s4[2], load_img(CAP_DIR / "07g_roster_awakening.png"), "zoom_in", "ACT 04 · 极限突破", "锻造满星词条 · 永久冲破属性上限"),
        (*s4[3], camp_start_img, "zoom_in", "ACT 04 · 搜打撤魔鬼合宿", "1月/7月 6×5雪山网格 · 绿/黄/红风险区"),
        (*s4[4], camp_grid_img, "zoom_out", "ACT 04 · 搜打撤魔鬼合宿", "12点体力搜刮 · 前2格保险箱 · 撤离大巴"),

        # Act 5
        (*s5[0], load_img(CAP_DIR / "08_lineup_diamond.png"), "zoom_in", "ACT 05 · 9守位棒球场布阵", "S/A/B适任守位 · 3套阵型切换 · 默契徽章"),
        (*s5[1], load_img(CAP_DIR / "12b_tournament_bracket.png"), "pan_left", "ACT 05 · 高燃赛场微操", "九宫格记分 · 关键局点战术微操"),
        (*s5[2], load_img(ART_DIR / "画风预览.jpg", contain=True), "zoom_in", "ACT 05 · 满屏漫画演出", "全垒打 & 150km+ 雷霆豪速球特写"),

        # Act 6
        (*s6[0], load_img(CAP_DIR / "09_schedule_modal.png"), "zoom_out", "ACT 06 · 全国64所名校", "八大赛区地域名校 · 刷EXP与锻造素材"),
        (*s6[1], load_img(CAP_DIR / "12_match_select_oct.png"), "zoom_in", "ACT 06 · 四大32进1全国赛", "国庆杯/新年杯/春季锦标赛/夏季总决赛"),
        (*s6[2], load_img(CAP_DIR / "10_story_dialog.png"), "zoom_in", "ACT 06 · 三幕12节点主线", "贯穿三年的热血漫画主线对话"),
        (*s6[3], build_rivals_quad_slide(), "zoom_in", "ACT 06 · 四大一生之敌", "沈凌云 · 顾清寒 · 秦烈阳 · 谢知行"),

        # Act 7
        (*s7[0], build_platform_slide(), "zoom_out", "ACT 07 · 全平台畅玩", "Win 5.5MB EXE / 网页 / 安卓 / iOS"),
        (*s7[1], build_outro_slide(), "zoom_in", "ACT 07 · 感谢观看", "点赞 · 投币 · 收藏 一键三连！"),
    ]
    return shots_spec, s7[1][0]


def render_video():
    sub_data = json.loads((AUDIO_DIR / "subtitles.json").read_text(encoding="utf-8"))
    subs = sub_data["subtitles"]
    acts_meta = sub_data["acts"]
    duration = float(sub_data["duration"])
    total_frames = int(round(duration * FPS))
    master_wav = AUDIO_DIR / "master_mix.wav"
    assert master_wav.exists(), f"Missing {master_wav}"

    print("[video] Generating Bilibili cover & upload info...")
    generate_bilibili_cover()
    write_upload_info(acts_meta)

    print("[video] Preloading storyboard shots...")
    shots, outro_start = build_shots(acts_meta)
    xfade = 0.35

    cmd = [
        FFMPEG,
        "-y",
        "-f", "rawvideo",
        "-vcodec", "rawvideo",
        "-s", f"{W}x{H}",
        "-pix_fmt", "rgb24",
        "-r", str(FPS),
        "-i", "-",
        "-i", str(master_wav),
        "-c:v", "libx264",
        "-preset", "fast",
        "-crf", "20",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-b:a", "192k",
        "-shortest",
        "-movflags", "+faststart",
        str(OUT_MP4),
    ]
    print(f"[video] Streaming {total_frames} frames ({duration:.1f}s @ {FPS}fps) to FFmpeg -> {OUT_MP4}")
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)

    shot_idx = 0
    sub_idx = 0
    try:
        for f in range(total_frames):
            t = f / FPS
            while shot_idx < len(shots) - 1 and t >= shots[shot_idx][1]:
                shot_idx += 1
            s_start, s_end, s_img, s_mode, act_label, tag_label = shots[shot_idx]
            prog = max(0.0, min(1.0, (t - s_start) / max(0.001, s_end - s_start)))
            frame = ken_burns_frame(s_img, prog, s_mode)

            # Smooth crossfade with next shot during last 0.35s
            if shot_idx < len(shots) - 1 and (s_end - t) < xfade:
                n_start, n_end, n_img, n_mode, _, _ = shots[shot_idx + 1]
                alpha = max(0.0, min(1.0, 1.0 - (s_end - t) / xfade))
                next_frame = ken_burns_frame(n_img, 0.0, n_mode)
                frame = Image.blend(frame, next_frame, alpha)

            draw = ImageDraw.Draw(frame, "RGBA")

            # 1) Top-left Act pill & Top-right Keyword pill (skip on full custom outro for clean look)
            if t < outro_start:
                bbox_a = draw.textbbox((0, 0), act_label, font=F_ACT)
                aw = bbox_a[2] - bbox_a[0] + 44
                draw.rounded_rectangle([32, 26, 32 + aw, 74], radius=24, fill=(15, 23, 42, 205), outline=(250, 204, 21, 230), width=2)
                draw.ellipse([46, 42, 62, 58], fill=(250, 204, 21, 255))
                draw.text((70, 35), act_label, font=F_ACT, fill=(254, 240, 138, 255))

                bbox_t = draw.textbbox((0, 0), tag_label, font=F_TAG)
                tw = bbox_t[2] - bbox_t[0] + 42
                draw.rounded_rectangle([W - 32 - tw, 26, W - 32, 74], radius=24, fill=(30, 58, 138, 210), outline=(147, 197, 253, 230), width=2)
                draw.text((W - 32 - tw + 21, 35), tag_label, font=F_TAG, fill=(255, 255, 255, 255))

            # 2) Opening flash title card (0.3s - 4.3s)
            if 0.3 <= t <= 4.3:
                fade = min(1.0, (t - 0.3) / 0.4, (4.3 - t) / 0.4)
                a_bg = int(195 * fade)
                a_fg = int(255 * fade)
                draw.rounded_rectangle([340, 390, W - 340, 620], radius=28, fill=(15, 23, 42, a_bg), outline=(250, 204, 21, a_fg), width=5)
                draw_text_outlined(draw, (W // 2, 468), "青春全垒打：棒球学院物语", load_font(FONT_BOLD, 76), fill=(254, 240, 138, a_fg), stroke_fill=(15, 23, 42, a_fg), stroke_width=6, anchor="mm")
                draw_text_outlined(draw, (W // 2, 558), "v2.0 中国名校版全要素介绍 · 开罗风 × 热血棒球", load_font(FONT_BOLD, 34), fill=(255, 255, 255, a_fg), stroke_fill=(15, 23, 42, a_fg), stroke_width=4, anchor="mm")

            # 3) Active Bilibili-style hardcoded subtitles
            while sub_idx < len(subs) - 1 and t > subs[sub_idx]["end"]:
                sub_idx += 1
            cur_sub = subs[sub_idx] if sub_idx < len(subs) else None
            if cur_sub and cur_sub["start"] <= t <= cur_sub["end"]:
                lines = wrap_chinese(cur_sub["text"], max_chars=34)
                line_h = 52
                box_h = len(lines) * line_h + 26
                max_lw = max(draw.textbbox((0, 0), ln, font=F_SUB)[2] for ln in lines)
                box_w = min(W - 120, max_lw + 64)
                bx0 = (W - box_w) // 2
                by0 = H - 28 - box_h
                draw.rounded_rectangle([bx0, by0, bx0 + box_w, by0 + box_h], radius=16, fill=(10, 16, 30, 185))
                for li, ln in enumerate(lines):
                    ly = by0 + 13 + li * line_h + line_h // 2
                    draw_text_outlined(draw, (W // 2, ly), ln, F_SUB, fill=(255, 255, 255, 255), stroke_fill=(10, 16, 30, 255), stroke_width=4, anchor="mm")

            # 4) Bottom 5px Koshien timeline progress bar
            bar_w = int(W * (t / duration))
            draw.rectangle([0, H - 5, W, H], fill=(15, 23, 42, 180))
            draw.rectangle([0, H - 5, bar_w, H], fill=(250, 204, 21, 255))

            proc.stdin.write(frame.tobytes())
            if f % 450 == 0:
                print(f"[video] Progress: {f}/{total_frames} frames ({t:.1f}s / {duration:.0f}s)")

        proc.stdin.close()
        stderr = proc.stderr.read().decode("utf-8", errors="ignore")
        ret = proc.wait()
        if ret != 0:
            print("[video] FFmpeg error:\n", stderr[-1200:])
            sys.exit(ret)
        print(f"[video] SUCCESS! Output MP4: {OUT_MP4} ({OUT_MP4.stat().st_size / (1024*1024):.2f} MB)")
    except Exception:
        proc.kill()
        raise


if __name__ == "__main__":
    render_video()
