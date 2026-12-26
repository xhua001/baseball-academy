import type { HeroineId } from '../engine/types';

export type HeroineCue = 'greet' | 'encourage' | 'date' | 'act3' | 'cheer' | 'confess';
type AnnouncerCue = 'play_ball' | 'strike_out' | 'home_run' | 'grand_slam' | 'double_play'
  | 'diving_catch' | 'zone_awake' | 'rival_duel' | 'clutch_time' | 'victory' | 'champion' | 'award_ceremony';
export type VoiceClipId = `${HeroineId}_${HeroineCue}` | AnnouncerCue;
type Voice = `zh-CN-${string}Neural`;
type Rate = `${'+' | '-'}${number}%`;
interface VoiceScript {
  heroines: Record<HeroineId, { voice: Voice; rate: Rate; lines: Record<HeroineCue, string> }>;
  announcer: Record<AnnouncerCue, readonly [Voice, Rate, string]>;
}

// Keep this literal valid JSON. generate_voice_pack.py reads it without running JS.
const script = {
  "heroines": {
    "xiaoxia": {
      "voice": "zh-CN-XiaoyiNeural", "rate": "+7%",
      "lines": {
        "greet": "早呀！手套带了没？今天的第一球，我来接！",
        "encourage": "九十九下，收工！剩下那一下，明早我陪你补！",
        "date": "汽水冒泡啦！来，碰一下，庆祝今天只有咱们俩！",
        "act3": "你扑出去的时候，我连加油都忘了喊。你吓死我了。",
        "cheer": "呼吸，抬头！小夏在这里接你回本垒！",
        "confess": "我喜欢你。明天见面，能不能换我当你的女朋友？"
      }
    },
    "zhiqiu": {
      "voice": "zh-CN-XiaoxiaoNeural", "rate": "-4%",
      "lines": {
        "greet": "早。过来看这三个红圈，我的预测居然全错了。",
        "encourage": "别急着挥棒。注意捕手的脚步，听得出来吗？",
        "date": "咖啡馆靠窗的座位，我订了两张。今天，手账留在家里。",
        "act3": "第六局的暗号，如果重来一次，你还会信我吗？",
        "cheer": "这一球，按你看见的打。我信你。",
        "confess": "我想和你约会。每个周三都好，哪怕只去楼下吃碗面。你愿意吗？"
      }
    },
    "shuyao": {
      "voice": "zh-CN-XiaohanNeural", "rate": "-3%",
      "lines": {
        "greet": "早安。赞助企划的第一页，能留给第一次上场的队员吗？",
        "encourage": "请再试一次吧。你一笑，整座看台都会跟着笑呢。",
        "date": "外滩的烟花真美。咦，你怎么一直看着我呀？",
        "act3": "要是连赞助都谈不下来，我还可以坐在你们那边吗？",
        "cheer": "看左外野！第一排那个喊破音的人是我！",
        "confess": "第二行，允许我以女朋友的身份，做你终身专属的头号球迷。"
      }
    },
    "wen_zhixia": {
      "voice": "zh-CN-XiaoruiNeural", "rate": "+9%",
      "lines": {
        "greet": "嗨，申江的王牌！接受采访前，先叫声姐姐听听？",
        "encourage": "头版标题我都想好啦！接下来，就看你这一棒了！",
        "date": "雨打在梧桐叶上的声音，像不像一整条街都在按快门？",
        "act3": "那张照片，我留在暗房了。你哭的时候，我该先把糖递给你。",
        "cheer": "别看镜头，朝前跑！这一页我来替你留着！",
        "confess": "我喜欢你很久了。第三十七张，能拍一张我们第一次约会的照片吗？"
      }
    },
    "lu_zhaoning": {
      "voice": "zh-CN-XiaochenNeural", "rate": "-5%",
      "lines": {
        "greet": "申江的，退后三步。小心脚下，我可不想赢一个伤员。",
        "encourage": "联合合宿，明早六点。敢迟到，就别想再接我的挑战书。",
        "date": "雨还没停。往我这边站一点，雨棚就这么宽。",
        "act3": "别看我的手。奇怪，在他们面前，我明明一点都没抖。",
        "cheer": "堂堂正正地来，让我看到你最好的那一球。",
        "confess": "我喜欢你。以后在球场上做对手，走出球场，做我的恋人吧。"
      }
    }
  },
  "announcer": {
    "play_ball": ["zh-CN-YunxiNeural", "+8%", "比赛开始！"],
    "strike_out": ["zh-CN-YunxiNeural", "+12%", "好球！三振出局！"],
    "home_run": ["zh-CN-YunxiNeural", "+12%", "全垒打！球飞出球场了！"],
    "grand_slam": ["zh-CN-YunxiNeural", "+14%", "满贯全垒打！全场沸腾！"],
    "double_play": ["zh-CN-YunyangNeural", "+11%", "漂亮的双杀守备！"],
    "diving_catch": ["zh-CN-YunxiNeural", "+11%", "不可思议的飞扑接杀！"],
    "zone_awake": ["zh-CN-YunxiNeural", "+8%", "王牌觉醒！进入极意 Zone 状态！"],
    "rival_duel": ["zh-CN-YunyangNeural", "+7%", "宿命对决！王牌正面交锋！"],
    "clutch_time": ["zh-CN-YunyangNeural", "+10%", "决胜时刻，一球定胜负！"],
    "victory": ["zh-CN-YunxiNeural", "+8%", "比赛结束，精彩的胜利！"],
    "champion": ["zh-CN-YunxiNeural", "+10%", "全国制霸！冠军诞生了！"],
    "award_ceremony": ["zh-CN-YunyangNeural", "+3%", "全国高校棒球年度大赏，现在揭晓！"]
  }
} as const satisfies VoiceScript;

export interface VoiceClip {
  id: VoiceClipId;
  kind: 'heroine' | 'announcer';
  heroineId?: HeroineId;
  voice: Voice;
  rate: Rate;
  text: string;
  path: `./assets/voice/${VoiceClipId}.mp3`;
}

export const VOICE_CLIPS: readonly VoiceClip[] = [
  ...(Object.keys(script.heroines) as HeroineId[]).flatMap(heroineId => {
    const { voice, rate, lines } = script.heroines[heroineId];
    return (Object.keys(lines) as HeroineCue[]).map((cue): VoiceClip => {
      const id = `${heroineId}_${cue}` as const;
      return { id, kind: 'heroine', heroineId, voice, rate, text: lines[cue], path: `./assets/voice/${id}.mp3` };
    });
  }),
  ...(Object.keys(script.announcer) as AnnouncerCue[]).map((id): VoiceClip => {
    const [voice, rate, text] = script.announcer[id];
    return { id, kind: 'announcer', voice, rate, text, path: `./assets/voice/${id}.mp3` };
  }),
];
