import asyncio
import json
import math
import subprocess
import wave
from pathlib import Path
import numpy as np
from scipy.signal import butter, lfilter
import edge_tts
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parents[2]
AUDIO_DIR = ROOT / "scripts" / "video" / "audio_out"
AUDIO_DIR.mkdir(parents=True, exist_ok=True)
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
SR = 44100

# Natural, conversational, youthful male voice (much warmer & less announcer-y than Yunyang)
# Rate -2% with ZERO artificial atempo speedup => ~0.9x of previous effective speed!
VOICE = "zh-CN-YunxiNeural"
VOICE_RATE = "-2%"
VOICE_PITCH = "+1Hz"

ACTS = [
    {
        "act": 1,
        "title": "黄金开场 · 开罗风×热血甲子园",
        "lines": [
            "如果把开罗式的 2.5D 校园模拟经营，和《钻石王牌》《棒球大联盟》那种热血到起鸡皮疙瘩的甲子园结合起来，会是什么体验？",
            "今天用 3 分钟，带你一口气看完我做的棒球学院经营养成游戏——《青春全垒打：棒球学院物语》！",
        ],
    },
    {
        "act": 2,
        "title": "上海申江中学启程 · 9月入学与日漫群像",
        "lines": [
            "游戏从上海申江中学每年 9 月新生入学开始，陪你走完高一到高三整整 36 个月的青春。",
            "全队内置 36 幅统一热血少年漫风格的独立男球员原画，还有林小夏、苏知秋、白书瑶三位经理全程陪伴。",
            "平时不仅要带队练球，还得盯着 11 月和 6 月的期中期末学业红线，不然主力挂科可是会被禁赛的！",
        ],
    },
    {
        "act": 3,
        "title": "2.5D 校园箱庭 · 赞助商与社团经营",
        "lines": [
            "校园经营这块是纯正的开罗味：28 种等距像素设施自由摆放，",
            "建造时能触发相性加成的建筑会自动金色置顶高亮，放下去还能看到金色虚线连线。",
            "除了建学校，你还要拉 12 家分级赞助商赚经费、办 8 种社团活动拉人气，把一所无名小校一步步经营成全国瞩目的棒球豪门！",
        ],
    },
    {
        "act": 4,
        "title": "v1.9 深度养成 · 「搜打撤」合宿小游戏",
        "lines": [
            "养成维度直接拉满！球员升级按品质领成长点，吃下觉醒料理甚至能把普通队员从 R 一路觉醒到 SSR！",
            "特技和装备全都能重复叠星升到满级 5 星，投手能亲手配出 8 种变化球库，完成 3 阶觉醒突破还能永久冲破属性上限！",
            "更上头的是每年 1 月和 7 月的「搜打撤」魔鬼合宿小游戏——",
            "带着 12 点体力深入高危区抢传说宝箱、打守关教官，前两格进保险箱，是见好就收坐大巴 100% 撤离，还是赌一把深入红区，全看你的胆量！",
        ],
    },
    {
        "act": 5,
        "title": "9守位棒球场布阵 · 高燃赛场微操",
        "lines": [
            "排兵布阵告别枯燥列表，直接把球员拖上 9 守位棒球钻石场！",
            "每位球员都标明了 S、A、B 适任守位，还能保存 3 套阵型一键切换——练习赛切练兵阵，大赛切主力阵！",
            "固定投捕、黄金二游和中心打线一起打比赛，还会越打越默契。",
            "到了赛场，关键局点自动暂停交给你临场指挥，轰出全垒打或飙出 150 公里以上豪速球，直接触发满屏热血漫画演出！",
        ],
    },
    {
        "act": 6,
        "title": "四大 32 进 1 全国赛会 · 一生之敌三幕主线",
        "lines": [
            "赛制上我们做了彻底分层：平时上中下旬约战全国 64 所各地名校，专注刷经验、攒锻造素材、磨合默契；",
            "而真正的重头戏，是每年 10 月全国国庆杯、1 月全国新年杯、5 月全国春季锦标赛和 8 月全国夏季总决赛四场 32 进 1 全国赛会！",
            "只有在大赛中赢球，才有资格 3 选 1 招揽名门强援，杀进四强和决赛直接保底 SSR！",
            "贯穿三年的 12 幕热血主线里，你还会在赛场上直面沈凌云、顾清寒、秦烈阳、谢知行四位「一生之敌」，无论输赢都有专属宿命剧情！",
        ],
    },
    {
        "act": 7,
        "title": "全平台畅玩 · 毕业夕阳与一键三连",
        "lines": [
            "目前游戏已经打通 Windows 5.5MB 单文件 EXE（双击即玩）、网页版、安卓 APK 和 iOS 全平台，还支持多周目继承！",
            "如果你也喜欢开罗经营或者热血棒球，别忘了点赞、投币、收藏一键三连！",
            "评论区告诉我你最想加入的新玩法或新球种，我们下个版本见，拜拜！",
        ],
    },
]


def mp3_to_wav_array(mp3_path: Path) -> np.ndarray:
    wav_path = mp3_path.with_suffix(".wav")
    cmd = [FFMPEG, "-y", "-i", str(mp3_path), "-ar", str(SR), "-ac", "1", "-f", "wav", str(wav_path)]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    with wave.open(str(wav_path), "rb") as wf:
        raw = wf.readframes(wf.getnframes())
        arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    nz = np.where(np.abs(arr) > 0.008)[0]
    if len(nz) > 0:
        pad = int(0.06 * SR)
        arr = arr[max(0, nz[0] - pad) : min(len(arr), nz[-1] + pad)]
    return arr


async def synthesize_all_lines():
    results = []
    for act in ACTS:
        act_lines = []
        for idx, text in enumerate(act["lines"]):
            mp3_path = AUDIO_DIR / f"vo_v2_act{act['act']}_line{idx}.mp3"
            comm = edge_tts.Communicate(
                text, voice=VOICE, rate=VOICE_RATE, pitch=VOICE_PITCH
            )
            await comm.save(str(mp3_path))
            arr = mp3_to_wav_array(mp3_path)
            act_lines.append({"text": text, "arr": arr, "dur": len(arr) / SR})
        results.append({"act": act, "lines": act_lines})
    return results


# ---------------- YOUTHFUL ANIME KOSHIEN BRASS-POP SYNTHESIZER ----------------

def midi_to_freq(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def synth_bright_brass(midi: float, dur: float, amp: float = 0.22, bright: float = 1.0) -> np.ndarray:
    """Sunny, youthful Japanese anime trumpet/alto-sax brass."""
    n = max(1, int(dur * SR))
    t = np.arange(n, dtype=np.float32) / SR
    f0 = midi_to_freq(midi)
    vib = 1.0 + 0.003 * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - 0.12) * 5.0, 0.0, 1.0)
    phase = np.cumsum(2 * np.pi * f0 * vib / SR)
    sig = (
        1.00 * np.sin(phase)
        + 0.72 * bright * np.sin(2 * phase)
        + 0.45 * bright * np.sin(3 * phase)
        + 0.24 * bright * np.sin(4 * phase)
        + 0.12 * bright * np.sin(5 * phase)
    )
    att = max(1, int(0.018 * SR))
    rel = max(1, int(min(0.07, dur * 0.32) * SR))
    env = np.ones(n, dtype=np.float32)
    env[:att] = np.linspace(0.0, 1.0, att)
    env[-rel:] = np.linspace(1.0, 0.0, rel)
    env *= (0.86 + 0.14 * np.exp(-t * 6.0))
    return (sig * env * (amp / 2.2)).astype(np.float32)


def synth_guitar_pluck(midi: float, dur: float, amp: float = 0.14) -> np.ndarray:
    """Bright J-Pop / anime summer acoustic-electric guitar strum note."""
    n = max(1, int(dur * SR))
    t = np.arange(n, dtype=np.float32) / SR
    f0 = midi_to_freq(midi)
    sig = (
        1.0 * np.sin(2 * np.pi * f0 * t)
        + 0.55 * np.sin(4 * np.pi * f0 * t) * np.exp(-t * 3.0)
        + 0.30 * np.sin(6 * np.pi * f0 * t) * np.exp(-t * 5.5)
        + 0.15 * np.sin(8 * np.pi * f0 * t) * np.exp(-t * 8.0)
    )
    env = np.clip(t / 0.006, 0.0, 1.0) * np.exp(-t * 4.2)
    return (sig * env * amp).astype(np.float32)


def synth_glockenspiel(midi: float, dur: float = 0.45, amp: float = 0.12) -> np.ndarray:
    """Sparkling summer-sky glockenspiel chime for youthful anime energy."""
    n = max(1, int(dur * SR))
    t = np.arange(n, dtype=np.float32) / SR
    f0 = midi_to_freq(midi)
    sig = (
        1.0 * np.sin(2 * np.pi * f0 * t)
        + 0.28 * np.sin(2 * np.pi * f0 * 2.756 * t) * np.exp(-t * 14.0)
    )
    env = np.clip(t / 0.003, 0.0, 1.0) * np.exp(-t * 6.5)
    return (sig * env * amp).astype(np.float32)


def synth_pop_bass(midi: float, dur: float, amp: float = 0.24) -> np.ndarray:
    """Bouncy J-Pop electric bass."""
    n = max(1, int(dur * SR))
    t = np.arange(n, dtype=np.float32) / SR
    f0 = midi_to_freq(midi)
    sig = 1.0 * np.sin(2 * np.pi * f0 * t) + 0.48 * np.sin(4 * np.pi * f0 * t) * np.exp(-t * 2.0) + 0.16 * np.sin(6 * np.pi * f0 * t) * np.exp(-t * 4.0)
    att = max(1, int(0.010 * SR))
    rel = max(1, int(min(0.06, dur * 0.3) * SR))
    env = np.ones(n, dtype=np.float32)
    env[:att] = np.linspace(0, 1, att)
    env[-rel:] = np.linspace(1, 0, rel)
    return (sig * env * (amp / 1.5)).astype(np.float32)


def synth_piano_pad(midi: float, dur: float, amp: float = 0.16) -> np.ndarray:
    n = max(1, int(dur * SR))
    t = np.arange(n, dtype=np.float32) / SR
    f0 = midi_to_freq(midi)
    sig = (
        1.0 * np.sin(2 * np.pi * f0 * t)
        + 0.35 * np.sin(4 * np.pi * f0 * t) * np.exp(-t * 1.3)
        + 0.14 * np.sin(6 * np.pi * f0 * t) * np.exp(-t * 2.4)
    )
    env = np.clip(t / 0.012, 0, 1) * np.exp(-t * 0.72)
    rel = max(1, int(min(0.25, dur * 0.3) * SR))
    env[-rel:] *= np.linspace(1, 0, rel)
    return (sig * env * amp).astype(np.float32)


def synth_hihat(amp: float = 0.10, open_hh: bool = False) -> np.ndarray:
    dur = 0.14 if open_hh else 0.055
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    rng = np.random.default_rng(13 if open_hh else 11)
    noise = rng.standard_normal(n).astype(np.float32)
    b, a = butter(2, 6500 / (SR / 2), btype="high")
    hh = lfilter(b, a, noise).astype(np.float32) * np.exp(-t * (18.0 if open_hh else 55.0))
    return (hh * amp).astype(np.float32)


def synth_snare(amp: float = 0.21, accent: bool = False) -> np.ndarray:
    dur = 0.13 if not accent else 0.17
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    rng = np.random.default_rng(42 if accent else 7)
    noise = rng.standard_normal(n).astype(np.float32)
    b, a = butter(2, [1100 / (SR / 2), 8200 / (SR / 2)], btype="band")
    sn = lfilter(b, a, noise).astype(np.float32) * np.exp(-t * (24.0 if not accent else 17.0))
    body = np.sin(2 * np.pi * (215.0 - 60.0 * np.exp(-t * 42.0)) * t) * np.exp(-t * 34.0)
    return ((sn * 0.85 + body * 0.45) * amp).astype(np.float32)


def synth_kick(amp: float = 0.34) -> np.ndarray:
    dur = 0.20
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    freq = 55.0 + 100.0 * np.exp(-t * 36.0)
    phase = np.cumsum(2 * np.pi * freq / SR)
    sig = np.sin(phase) * np.exp(-t * 13.5)
    return (sig * amp).astype(np.float32)


def synth_crash(amp: float = 0.18, dur: float = 1.2) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    rng = np.random.default_rng(101)
    noise = rng.standard_normal(n).astype(np.float32)
    b, a = butter(2, 3600 / (SR / 2), btype="high")
    cym = lfilter(b, a, noise).astype(np.float32) * np.exp(-t * 3.2)
    return (cym * amp).astype(np.float32)


def synth_bat_crack(amp: float = 0.62) -> np.ndarray:
    dur = 0.45
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    ring = (
        0.55 * np.sin(2 * np.pi * 1880 * t) * np.exp(-t * 14.0)
        + 0.45 * np.sin(2 * np.pi * 2780 * t) * np.exp(-t * 18.0)
        + 0.30 * np.sin(2 * np.pi * 3960 * t) * np.exp(-t * 24.0)
    )
    rng = np.random.default_rng(999)
    crack = rng.standard_normal(n).astype(np.float32) * np.exp(-t * 95.0) * 0.88
    return ((ring + crack) * amp).astype(np.float32)


def synth_crowd_cheer(dur: float = 3.5, amp: float = 0.14) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    rng = np.random.default_rng(2026)
    noise = rng.standard_normal(n).astype(np.float32)
    b, a = butter(2, [500 / (SR / 2), 2800 / (SR / 2)], btype="band")
    crowd = lfilter(b, a, noise).astype(np.float32)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.3
    return (crowd * env * amp).astype(np.float32)


def add_stereo(buf: np.ndarray, sig: np.ndarray, start_s: float, pan: float = 0.0):
    idx = int(start_s * SR)
    if idx >= len(buf) or idx + len(sig) <= 0:
        return
    s0 = max(0, -idx)
    d0 = max(0, idx)
    length = min(len(sig) - s0, len(buf) - d0)
    if length <= 0:
        return
    gl = math.cos((pan + 1.0) * math.pi / 4.0)
    gr = math.sin((pan + 1.0) * math.pi / 4.0)
    seg = sig[s0 : s0 + length]
    buf[d0 : d0 + length, 0] += seg * gl
    buf[d0 : d0 + length, 1] += seg * gr


def add_guitar_strum(buf: np.ndarray, chord_midis, t_s: float, dur: float, amp: float = 0.10, pan: float = 0.32):
    for i, m in enumerate(chord_midis):
        add_stereo(buf, synth_guitar_pluck(m, dur, amp), t_s + i * 0.012, pan)


def build_youthful_koshien_bgm(total_dur: float, act_bounds: dict) -> np.ndarray:
    """
    Sunny, youthful Japanese anime high-school baseball Koshien Brass-Pop BGM!
    Key: C Major / F Major with iconic 王道进行 (F -> G -> Em -> Am -> Dm -> G -> C)
    Layers: Bright Trumpet + Sax Harmony + Acoustic/Clean Guitar Strums + Glockenspiel Sparkles + J-Pop Drum Groove
    """
    total_n = int(total_dur * SR)
    bgm = np.zeros((total_n, 2), dtype=np.float32)

    # Classic Japanese Youth Anime "Royal Road" (王道进行) chords in C Major
    # 4 bars (16 beats): F -> G -> Em -> Am | Dm -> G -> C -> C/G
    royal_chords = [
        (41, [65, 69, 72, 76]),  # Fmaj7
        (43, [67, 71, 74, 79]),  # G
        (40, [64, 67, 71, 76]),  # Em7
        (45, [69, 72, 76, 79]),  # Am7
        (38, [62, 65, 69, 72]),  # Dm7
        (43, [67, 71, 74, 77]),  # G7
        (48, [60, 64, 67, 72]),  # C
        (43, [62, 67, 71, 74]),  # G/B turnaround
    ]

    a1_end = act_bounds[1][1]
    a3_end = act_bounds[3][1]
    a4_end = act_bounds[4][1]
    a6_end = act_bounds[6][1]

    # ---- SECTION 1 (Act 1): Sunny Anime Brass Opening Hook (156 BPM) ----
    beat = 60.0 / 156.0
    hook_mel = [
        (0.0, 76, 0.5), (0.5, 79, 0.5), (1.0, 81, 0.75), (1.75, 79, 0.25), (2.0, 84, 1.5),
        (4.0, 83, 0.5), (4.5, 81, 0.5), (5.0, 79, 1.0), (6.0, 76, 1.5),
        (8.0, 74, 0.5), (8.5, 76, 0.5), (9.0, 79, 0.75), (9.75, 81, 0.25), (10.0, 84, 1.0), (11.0, 83, 1.0),
        (12.0, 81, 0.5), (12.5, 79, 0.5), (13.0, 76, 1.0), (14.0, 84, 1.8),
    ]
    t_cur = 0.0
    while t_cur < a1_end - 0.3:
        add_stereo(bgm, synth_crash(0.20, 1.3), t_cur, 0.0)
        for b_off, note, b_len in hook_mel:
            t_s = t_cur + b_off * beat
            if t_s < a1_end - 0.2:
                add_stereo(bgm, synth_bright_brass(note, b_len * beat * 0.90, 0.21, 1.15), t_s, -0.22)
                add_stereo(bgm, synth_bright_brass(note - 4 if note in (76, 81, 84) else note - 5, b_len * beat * 0.90, 0.13, 0.85), t_s, 0.26)
                if b_off in (0.0, 2.0, 8.0, 10.0, 14.0):
                    add_stereo(bgm, synth_glockenspiel(note + 12, 0.42, 0.11), t_s, 0.35)
        for b in range(16):
            t_s = t_cur + b * beat
            if t_s >= a1_end - 0.15:
                break
            bass_n, chord = royal_chords[(b // 2) % 8]
            if b % 2 == 0:
                add_stereo(bgm, synth_kick(0.32), t_s, 0.0)
                add_stereo(bgm, synth_pop_bass(bass_n, beat * 0.9, 0.24), t_s, 0.0)
                add_guitar_strum(bgm, chord, t_s, beat * 1.2, 0.095, 0.34)
            else:
                add_stereo(bgm, synth_snare(0.21, accent=(b % 4 == 3)), t_s, -0.1)
                add_guitar_strum(bgm, chord, t_s + beat * 0.5, beat * 0.65, 0.075, -0.32)
            add_stereo(bgm, synth_hihat(0.09, False), t_s, 0.18)
            add_stereo(bgm, synth_hihat(0.08, b % 4 == 3), t_s + beat * 0.5, 0.18)
        t_cur += 16 * beat

    add_stereo(bgm, synth_bat_crack(0.58), 2.1, 0.0)
    add_stereo(bgm, synth_crowd_cheer(4.2, 0.15), 2.2, 0.0)

    # ---- SECTION 2 (Acts 2 & 3): Breezy Campus Youth Pop-Brass (142 BPM) ----
    beat = 60.0 / 142.0
    campus_mel = [
        (0.0, 76, 0.5), (0.5, 76, 0.5), (1.0, 79, 1.0), (2.0, 81, 0.5), (2.5, 79, 0.5), (3.0, 76, 1.0),
        (4.0, 74, 0.5), (4.5, 76, 0.5), (5.0, 79, 1.0), (6.0, 76, 1.5),
        (8.0, 72, 0.5), (8.5, 74, 0.5), (9.0, 76, 1.0), (10.0, 79, 0.5), (10.5, 81, 0.5), (11.0, 84, 1.0),
        (12.0, 83, 0.5), (12.5, 81, 0.5), (13.0, 79, 1.0), (14.0, 76, 1.5),
    ]
    t_cur = a1_end
    while t_cur < a3_end - 0.3:
        add_stereo(bgm, synth_crash(0.13, 1.0), t_cur, 0.1)
        for b_off, note, b_len in campus_mel:
            t_s = t_cur + b_off * beat
            if t_s < a3_end - 0.2:
                add_stereo(bgm, synth_bright_brass(note, b_len * beat * 0.84, 0.16, 0.92), t_s, -0.24)
                add_stereo(bgm, synth_glockenspiel(note + 12, 0.36, 0.08), t_s, 0.32)
        for b in range(16):
            t_s = t_cur + b * beat
            if t_s >= a3_end - 0.15:
                break
            bass_n, chord = royal_chords[(b // 2) % 8]
            if b % 2 == 0:
                add_stereo(bgm, synth_kick(0.25), t_s, 0.0)
                add_stereo(bgm, synth_pop_bass(bass_n, beat * 0.85, 0.20), t_s, 0.0)
                add_guitar_strum(bgm, chord, t_s, beat * 1.1, 0.09, 0.30)
            else:
                add_stereo(bgm, synth_snare(0.16, accent=(b % 4 == 3)), t_s, -0.14)
                add_guitar_strum(bgm, chord, t_s + beat * 0.5, beat * 0.6, 0.07, -0.30)
            add_stereo(bgm, synth_hihat(0.085, False), t_s, 0.16)
            add_stereo(bgm, synth_hihat(0.07, False), t_s + beat * 0.5, 0.16)
        t_cur += 16 * beat

    # ---- SECTION 3 (Act 4): Energetic Training & Extraction Camp Groove (148 BPM) ----
    beat = 60.0 / 148.0
    train_mel = [
        (0.0, 76, 0.5), (0.75, 79, 0.25), (1.0, 81, 0.5), (1.5, 84, 0.5), (2.0, 83, 1.0), (3.0, 81, 0.5), (3.5, 79, 0.5),
        (4.0, 76, 0.5), (4.75, 79, 0.25), (5.0, 81, 0.5), (5.5, 83, 0.5), (6.0, 84, 1.5),
        (8.0, 86, 0.5), (8.5, 84, 0.5), (9.0, 83, 0.5), (9.5, 81, 0.5), (10.0, 79, 1.0), (11.0, 81, 1.0),
        (12.0, 83, 0.5), (12.5, 81, 0.5), (13.0, 79, 0.5), (13.5, 76, 0.5), (14.0, 79, 1.5),
    ]
    t_cur = a3_end
    while t_cur < a4_end - 0.3:
        add_stereo(bgm, synth_crash(0.16, 1.1), t_cur, -0.1)
        for b_off, note, b_len in train_mel:
            t_s = t_cur + b_off * beat
            if t_s < a4_end - 0.2:
                add_stereo(bgm, synth_bright_brass(note, b_len * beat * 0.82, 0.18, 1.05), t_s, 0.20)
                add_stereo(bgm, synth_bright_brass(note - 5, b_len * beat * 0.82, 0.11, 0.80), t_s, -0.22)
        for b in range(16):
            t_s = t_cur + b * beat
            if t_s >= a4_end - 0.15:
                break
            bass_n, chord = royal_chords[(b // 2) % 8]
            add_stereo(bgm, synth_kick(0.30 if b % 2 == 0 else 0.16), t_s, 0.0)
            if b % 2 == 1:
                add_stereo(bgm, synth_snare(0.20, accent=True), t_s, 0.10)
            if b % 2 == 0:
                add_stereo(bgm, synth_pop_bass(bass_n, beat * 0.75, 0.23), t_s, 0.0)
                add_guitar_strum(bgm, chord, t_s, beat * 0.9, 0.095, -0.28)
            else:
                add_stereo(bgm, synth_pop_bass(bass_n + 12, beat * 0.55, 0.14), t_s + beat * 0.5, 0.0)
            add_stereo(bgm, synth_hihat(0.09, False), t_s, 0.20)
            add_stereo(bgm, synth_hihat(0.085, b % 4 == 3), t_s + beat * 0.5, 0.20)
        t_cur += 16 * beat

    # ---- SECTION 4 (Acts 5 & 6): PEAK YOUTH KOSHIEN ANTHEM (160 BPM, soaring brass + guitar + glockenspiel!) ----
    beat = 60.0 / 160.0
    anthem_mel = [
        (0.0, 79, 0.75), (0.75, 81, 0.25), (1.0, 84, 1.0), (2.0, 84, 0.5), (2.5, 86, 0.5), (3.0, 88, 1.0),
        (4.0, 86, 0.75), (4.75, 84, 0.25), (5.0, 81, 1.0), (6.0, 84, 1.5),
        (8.0, 81, 0.5), (8.5, 84, 0.5), (9.0, 86, 1.0), (10.0, 88, 0.5), (10.5, 86, 0.5), (11.0, 84, 1.0),
        (12.0, 81, 0.5), (12.5, 83, 0.5), (13.0, 84, 1.0), (14.0, 88, 1.8),
    ]
    t_cur = a4_end
    while t_cur < a6_end - 0.3:
        add_stereo(bgm, synth_crash(0.21, 1.3), t_cur, 0.0)
        for b_off, note, b_len in anthem_mel:
            t_s = t_cur + b_off * beat
            if t_s < a6_end - 0.2:
                add_stereo(bgm, synth_bright_brass(note, b_len * beat * 0.90, 0.21, 1.18), t_s, -0.26)
                add_stereo(bgm, synth_bright_brass(note - 12, b_len * beat * 0.90, 0.14, 0.92), t_s, 0.26)
                add_stereo(bgm, synth_glockenspiel(note, 0.38, 0.09), t_s, 0.0)
        for b in range(16):
            t_s = t_cur + b * beat
            if t_s >= a6_end - 0.15:
                break
            bass_n, chord = royal_chords[(b // 2) % 8]
            if b % 2 == 0:
                add_stereo(bgm, synth_kick(0.35), t_s, 0.0)
                add_stereo(bgm, synth_pop_bass(bass_n, beat * 0.85, 0.25), t_s, 0.0)
                add_guitar_strum(bgm, chord, t_s, beat * 0.95, 0.10, 0.35)
            else:
                add_stereo(bgm, synth_snare(0.22, accent=True), t_s, -0.14)
                add_guitar_strum(bgm, chord, t_s + beat * 0.5, beat * 0.6, 0.08, -0.35)
            add_stereo(bgm, synth_hihat(0.095, False), t_s, 0.20)
            add_stereo(bgm, synth_hihat(0.09, b % 4 == 3), t_s + beat * 0.5, 0.20)
        t_cur += 16 * beat

    # Stadium Homerun & Rival Climax accents
    a5_mid = (act_bounds[5][0] + act_bounds[5][1]) * 0.5 + 4.0
    add_stereo(bgm, synth_bat_crack(0.55), a5_mid, 0.0)
    add_stereo(bgm, synth_crowd_cheer(4.2, 0.14), a5_mid + 0.2, 0.0)
    add_stereo(bgm, synth_crowd_cheer(4.0, 0.12), act_bounds[6][0] + 15.0, 0.0)

    # ---- SECTION 5 (Act 7): Sunny Sunset Graduation Outro (warm piano + glockenspiel + soft brass) ----
    a7_start = a6_end
    add_stereo(bgm, synth_crash(0.16, 1.8), a7_start, 0.0)
    outro_chords = [
        (0.0, [65, 69, 72, 76], 3.8),  # Fmaj7
        (4.0, [67, 71, 74, 79], 3.8),  # G
        (8.0, [64, 67, 71, 76], 3.8),  # Em7
        (12.0, [69, 72, 76, 79], 3.8), # Am7
        (16.0, [62, 65, 69, 74], 3.8), # Dm7
        (20.0, [60, 64, 67, 72, 74], 4.5), # Cadd9 resolve
    ]
    for off, chord, dur in outro_chords:
        t_s = a7_start + off
        if t_s < total_dur - 0.5:
            for idx, n in enumerate(chord):
                add_stereo(bgm, synth_piano_pad(n, dur, 0.16), t_s + idx * 0.04, -0.25 + 0.14 * idx)
            add_stereo(bgm, synth_glockenspiel(chord[-1] + 12, 0.65, 0.09), t_s + 0.2, 0.22)

    outro_mel = [
        (0.5, 76, 1.4), (2.2, 79, 1.4), (4.5, 81, 1.4), (6.2, 79, 1.4),
        (8.5, 76, 1.4), (10.2, 74, 1.4), (12.5, 72, 2.4), (16.0, 74, 2.2), (19.0, 72, 4.0),
    ]
    for off, note, dur in outro_mel:
        t_s = a7_start + off
        if t_s < total_dur - 0.6:
            add_stereo(bgm, synth_bright_brass(note, dur, 0.13, 0.65), t_s, 0.0)

    # Gentle stereo ambience
    d1 = int(0.028 * SR)
    d2 = int(0.052 * SR)
    wet = np.zeros_like(bgm)
    wet[d1:, 0] += bgm[:-d1, 1] * 0.20
    wet[d2:, 1] += bgm[:-d2, 0] * 0.18
    bgm = bgm + wet

    # Clean fade out last 1.4s
    fo = int(1.4 * SR)
    bgm[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]
    return bgm


def main():
    print(f"[audio] Synthesizing natural ~0.9x voiceover via edge-tts ({VOICE}, rate={VOICE_RATE})...")
    vo_data = asyncio.run(synthesize_all_lines())

    # Dynamically place all 7 acts at 100% natural speed (ZERO artificial atempo speedup!)
    cur_t = 0.75  # Crisp 0.75s opening brass hook before voice starts
    subtitles = []
    act_bounds = {}
    placed_segments = []

    for item in vo_data:
        act = item["act"]
        act_start = 0.0 if act["act"] == 1 else cur_t
        if act["act"] > 1:
            cur_t += 0.55  # Clean breathing pause at act transition

        for l in item["lines"]:
            placed_segments.append((cur_t, l["arr"]))
            subtitles.append({
                "act": act["act"],
                "act_title": act["title"],
                "start": round(cur_t, 3),
                "end": round(cur_t + l["dur"], 3),
                "text": l["text"],
            })
            cur_t += l["dur"] + 0.30

        cur_t += 0.35
        act_end = round(cur_t, 2)
        act_bounds[act["act"]] = (round(act_start, 2), act_end)
        print(f"[audio] Act {act['act']}: {act_start:.2f}s -> {act_end:.2f}s ({act_end - act_start:.2f}s, {len(item['lines'])} lines)")

    total_dur = math.ceil(cur_t + 1.5)
    act_bounds[7] = (act_bounds[7][0], float(total_dur))
    print(f"[audio] Total natural duration: {total_dur:.1f}s ({total_dur/60:.2f} min)")

    total_n = int(total_dur * SR)
    vo_track = np.zeros(total_n, dtype=np.float32)
    for start_s, arr in placed_segments:
        idx = int(start_s * SR)
        end_idx = min(total_n, idx + len(arr))
        if end_idx > idx:
            vo_track[idx:end_idx] += arr[: end_idx - idx]

    print("[audio] Synthesizing Youthful Anime Koshien Brass-Pop BGM...")
    bgm = build_youthful_koshien_bgm(total_dur, act_bounds)

    # Smooth sidechain ducking
    win = int(0.18 * SR)
    vo_env = np.convolve(np.abs(vo_track), np.ones(win, dtype=np.float32) / win, mode="same")
    speech_mask = np.clip(vo_env * 14.0, 0.0, 1.0)
    duck_gain = 0.88 - 0.52 * speech_mask

    master = np.zeros((total_n, 2), dtype=np.float32)
    master[:, 0] = bgm[:, 0] * duck_gain * 0.72 + vo_track * 0.96
    master[:, 1] = bgm[:, 1] * duck_gain * 0.72 + vo_track * 0.96

    master = np.tanh(master * 1.04) / 1.04
    peak = float(np.max(np.abs(master))) or 1.0
    master = master * (0.89 / peak)

    out_wav = AUDIO_DIR / "master_mix.wav"
    pcm = (np.clip(master, -1.0, 1.0) * 32767.0).astype(np.int16)
    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

    acts_meta = [
        {"act": a["act"], "title": a["title"], "start": act_bounds[a["act"]][0], "end": act_bounds[a["act"]][1]}
        for a in ACTS
    ]
    sub_json = AUDIO_DIR / "subtitles.json"
    sub_json.write_text(
        json.dumps({"duration": float(total_dur), "acts": acts_meta, "subtitles": subtitles}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"[audio] Done! Master WAV: {out_wav} ({total_dur:.1f}s), Subtitles: {len(subtitles)} lines")


if __name__ == "__main__":
    main()
