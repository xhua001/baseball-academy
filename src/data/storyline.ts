import { RivalCharacterDef, RivalCharacterId, StoryNodeDef } from '../engine/types';

export const RIVAL_CHARACTERS: RivalCharacterDef[] = [
  {
    id: 'r01_amagi',
    code: 'R01',
    isLifelongRival: true,
    recruitable: false,
    name: '沈凌云',
    epithet: '帝王豪速球',
    schoolId: 'summer_emperor',
    schoolName: '北京燕园附中',
    positionLabel: '右投王牌 · 161km/h',
    portraitUrl: './assets/manga/rivals/r01_amagi.webp',
    accentColor: '#b91c1c',
    summary:
      '高一即带队登顶的绝对王者，锋利银白短发配深红暗金帝王队服。只承认能接下自己全力的对手，在全国夏季总决赛决赛九局满球数等待终极一战。',
    signatureQuote: '能把我的 161 公里打进外野的，全高中棒球界只有你一个。',
    faceOffQuote: '站上这片黑土的资格，就用你的球棒来证明吧！',
    clutchQuotes: [
      '161 公里的直球就在这里——接得住吗？',
      '别让我失望，拿出你全部的青春来打这一球！',
      '不错……这才是配得上决赛的挥棒！',
    ],
    winReaction: '……哼，真没想到能把我逼到这一步。职棒的舞台上，我们再分高下！',
    lossReaction: '记住这颗球穿过好球带的风声吧。明年夏天，我要打败更强的你。',
  },
  {
    id: 'r02_shiratori',
    code: 'R02',
    isLifelongRival: true,
    recruitable: false,
    name: '顾清寒',
    epithet: '冰原魔球',
    schoolId: 'spring_king',
    schoolName: '南京金陵实验',
    positionLabel: '左投王牌 · 消失滑球',
    portraitUrl: './assets/manga/rivals/r02_shiratori.webp',
    accentColor: '#6d28d9',
    summary:
      '全国春季锦标赛卫冕冠军，优雅寡言的控球美学主义者。以近乎洁癖的边角控球与消失滑球压制蛮力打者，直到被主角用选球眼打破神话。',
    signatureQuote: '挥棒再快，打不到好球带边角也是徒劳……让我看看你的成长。',
    faceOffQuote: '粗暴的挥棒会玷污投手丘。请让我领教你们的精密度。',
    clutchQuotes: [
      '外角低球，差一厘米就是完美坏球……你看得清吗？',
      '消失滑球的轨迹，你已经跟不上了。',
      '竟然选掉了这一球……有意思。',
    ],
    winReaction: '……是我输了。那一记反方向安打，比我的配球更美。',
    lossReaction: '光靠热血打不穿冰原。回去磨练选球眼，下一个春天我还在决赛等你。',
  },
  {
    id: 'r03_kurosawa',
    code: 'R03',
    isLifelongRival: true,
    recruitable: false,
    name: '秦烈阳',
    epithet: '宿命青梅',
    schoolId: 'summer_dragon',
    schoolName: '广州岭南执信',
    positionLabel: '四棒重炮 · 外野手',
    portraitUrl: './assets/manga/rivals/r03_kurosawa.webp',
    accentColor: '#ea580c',
    summary:
      '初中时期的黄金搭档，升高中后转投岭南名门。鼻梁贴着创可贴、外冷内热的炽热强打，“只有我能把你的决胜球轰出记分板”。',
    signatureQuote: '能把你最强决胜球轰出记分板的，从初中起就只有我！',
    faceOffQuote: '终于追上来了啊！今天可别指望我会手下留情！',
    clutchQuotes: [
      '喂，别投那种软绵绵的球，把决胜球扔到正中间来！',
      '初中那时候的约定，今天就在全国总决赛用全垒打兑现吧！',
      '哈哈！我就知道你会从正面攻过来！',
    ],
    winReaction: '切……真不甘心啊！不过，能和你打完这场对轰，高中三年值了！',
    lossReaction: '少露出那副表情！赶紧变强，下次我要把你最得意的王牌球轰出球场！',
  },
  {
    id: 'r04_mikage',
    code: 'R04',
    isLifelongRival: true,
    recruitable: false,
    name: '谢知行',
    epithet: '球场棋手',
    schoolId: 'west_academy',
    schoolName: '成都蓉城七中',
    positionLabel: '队长 · 数据智将捕手',
    portraitUrl: './assets/manga/rivals/r04_mikage.webp',
    accentColor: '#15803d',
    summary:
      '戴半框眼镜的数据鬼才捕手，能通过微小动作看穿对手配球与挥棒习惯。高一锁死主角打线，终成全联盟最懂彼此的棋逢对手。',
    signatureQuote: '你挥棒前左肩会下沉 0.2 秒——顺带一提，这一球，是坏球哦。',
    faceOffQuote: '你们最近五场的击球热区我全背下来了，准备怎么破局呢？',
    clutchQuotes: [
      '暗号已经看穿了——内野前趋，封死短打路线！',
      '这个球数下，你 78% 的概率会追打外角滑球。',
      '居然跳出了我的数据模型……看来得重写笔记了。',
    ],
    winReaction: '精彩的战术博弈。看来热血有时候确实能改写概率分布呢。',
    lossReaction: '棒球不是凭感觉挥棒的游戏。欢迎随时来蓉城七中找我复盘。',
  },
];

export const RIVAL_CHARACTER_MAP: Record<RivalCharacterId, RivalCharacterDef> =
  Object.fromEntries(RIVAL_CHARACTERS.map((r) => [r.id, r])) as Record<
    RivalCharacterId,
    RivalCharacterDef
  >;

export const SCHOOL_TO_RIVAL_MAP: Record<string, RivalCharacterDef> =
  Object.fromEntries(RIVAL_CHARACTERS.map((r) => [r.schoolId, r]));

export const STORY_ACT_NAMES: Record<1 | 2 | 3, string> = {
  1: '第一幕 · 高一「破冰与初挫」',
  2: '第二幕 · 高二「淬炼与反击」',
  3: '第三幕 · 高三「终局与封神」',
};

export const STORY_NODES: StoryNodeDef[] = [
  // ==================== 第一幕：高一 ====================
  {
    id: 'm01_sakura_oath',
    act: 1,
    order: 1,
    title: '金秋开学·青春誓言',
    subtitle: '高一 9 月 · 青春启程',
    mood: 'sakura',
    triggerType: 'monthly',
    triggerYear: 1,
    triggerMonth: 9,
    lines: [
      {
        speaker: 'narrator',
        side: 'center',
        text: '金秋九月的晨光洒满红土球场，伴随着新学年的钟声，这座怀揣梦想的棒球部迎来了全新的三年篇章。',
      },
      {
        speaker: 'manager_xiaoxia',
        side: 'right',
        text: '欢迎正式加入棒球部！虽然现在只有几块旧垒包，但只要大家齐心协力，三年后一定能站上全国总决赛！',
      },
      {
        speaker: 'manager_zhiqiu',
        side: 'right',
        text: '我已整理好本校的训练与校园建设计划。合理搭配设施相性、在练习赛中磨合默契，并在四大 32 强全国赛招揽强援，是逆袭名门的关键。',
      },
      {
        speaker: 'protagonist',
        side: 'left',
        text: '从今天起，三年 36 个月——我们要把这所学校的名字，响彻整个全国总决赛，乃至世界之巅！',
      },
    ],
    reward: {
      funds: 300,
      points: { batting: 10, pitching: 10, stamina: 10, tactics: 10 },
    },
    rewardSummary: '资金 +300，四维训练点数各 +10',
  },
  {
    id: 'm02_homura_reunion',
    act: 1,
    order: 2,
    title: '校门重逢·火焰宣战',
    subtitle: '高一 11 月 · 宿命青梅现身',
    mood: 'summer',
    triggerType: 'monthly',
    triggerYear: 1,
    triggerMonth: 11,
    featuredRivalIds: ['r03_kurosawa'],
    unlockRivalIds: ['r03_kurosawa'],
    lines: [
      {
        speaker: 'narrator',
        side: 'center',
        text: '梅雨初歇的傍晚，一名身穿藏青焰红豪门队服的少年扛着木棒停在了校门口。',
      },
      {
        speaker: 'r03_kurosawa',
        side: 'right',
        text: '哟，这不是初中时候说要一起称霸全国总决赛的家伙吗？真没想到你跑来这种无名小校啊。',
      },
      {
        speaker: 'protagonist',
        side: 'left',
        text: '秦烈阳……你去了广州岭南执信？不管在哪所学校，约定我都不会忘。',
      },
      {
        speaker: 'r03_kurosawa',
        side: 'right',
        text: '哼，那就别在地区预选就早早淘汰！等站上全国总决赛，我会把你的决胜球直接轰出记分板！',
      },
      {
        speaker: 'manager_yuzhi',
        side: 'left',
        text: '好嚣张的家伙……不过眼神好认真！我们绝对不能输给他，加油加油！',
      },
    ],
    reward: {
      points: { batting: 20, stamina: 10 },
      reputation: 5,
    },
    rewardSummary: '打击点 +20，体能点 +10，解锁宿敌【秦烈阳】档案',
  },
  {
    id: 'm03_data_wall',
    act: 1,
    order: 3,
    title: '数据之壁',
    subtitle: '高一 12 月 · 初遇蓉城七中智将',
    mood: 'sunset',
    triggerType: 'monthly',
    triggerYear: 1,
    triggerMonth: 12,
    triggerSchoolIds: ['west_academy'],
    featuredRivalIds: ['r04_mikage'],
    unlockRivalIds: ['r04_mikage'],
    lines: [
      {
        speaker: 'narrator',
        side: 'center',
        text: '秋风起，场边出现了一位戴着银色细框眼镜、手持厚重数据本的捕手。',
      },
      {
        speaker: 'r04_mikage',
        side: 'right',
        text: '初次见面，我是成都蓉城七中队长谢知行。顺路观摩了你们的打线——挥棒很有气势，可惜配球与跑垒过于单调。',
      },
      {
        speaker: 'manager_zhiqiu',
        side: 'left',
        text: '他一眼就看穿了我们最近三场的击球倾向……蓉城七中的数据棒球果然名不虚传。',
      },
      {
        speaker: 'r04_mikage',
        side: 'right',
        text: '想突破省市名门，光靠蛮力是不够的。什么时候你们练出了让我算不到的战术，再来挑战蓉城七中吧。',
      },
    ],
    winLines: [
      {
        speaker: 'r04_mikage',
        side: 'right',
        text: '……有意思，竟然真的打破了我的预测模型。你们的成长速度，我必须重新评估了。',
      },
    ],
    lossLines: [
      {
        speaker: 'manager_zhiqiu',
        side: 'left',
        text: '这次被谢知行彻底摸透了习惯……但我也记下了蓉城七中的配球规律，下次一定把他们拉下马！',
      },
    ],
    reward: {
      points: { tactics: 25, batting: 10 },
    },
    rewardSummary: '战术点 +25，打击点 +10，解锁宿敌【谢知行】档案',
  },
  {
    id: 'm04_winter_emperor',
    act: 1,
    order: 4,
    title: '寒冬电视里的绝对王者',
    subtitle: '高一 1 月 · 161km/h 的震撼',
    mood: 'winter',
    triggerType: 'monthly',
    triggerYear: 1,
    triggerMonth: 1,
    featuredRivalIds: ['r01_amagi'],
    unlockRivalIds: ['r01_amagi'],
    lines: [
      {
        speaker: 'narrator',
        side: 'center',
        text: '冬训后的部室里，电视正转播华北强豪邀请赛。银发右投一记 158km/h 火球将四棒直接三振。',
      },
      {
        speaker: 'r01_amagi',
        side: 'right',
        text: '（电视采访）北京燕园附中的目标从来不是“打进全国总决赛”，而是全胜卫冕。全国上下，有谁配站在我面前？',
      },
      {
        speaker: 'protagonist',
        side: 'left',
        text: '沈凌云……同为高一竟然已经强到这种地步。但我绝不会只当电视机前的观众！',
      },
      {
        speaker: 'manager_xiaoxia',
        side: 'left',
        text: '来，喝杯热姜茶暖暖身子！冬天打好体能底子，开春我们就让全国记住我们的名字！',
      },
    ],
    reward: {
      fatigueRecover: 30,
      points: { pitching: 20, stamina: 15 },
    },
    rewardSummary: '全员疲劳 -30%，投球点 +20，体能点 +15，解锁宿敌【沈凌云】档案',
  },

  // ==================== 第二幕：高二 ====================
  {
    id: 'm05_ice_pitcher',
    act: 2,
    order: 5,
    title: '冰原魔球·春季试炼',
    subtitle: '高二 5 月 · 南京金陵实验',
    mood: 'sakura',
    triggerType: 'monthly',
    triggerYear: 2,
    triggerMonth: 5,
    triggerSchoolIds: ['spring_king'],
    featuredRivalIds: ['r02_shiratori'],
    unlockRivalIds: ['r02_shiratori'],
    lines: [
      {
        speaker: 'narrator',
        side: 'center',
        text: '全国春季锦标赛赛场通道内，金陵实验的紫白队服一尘不染。左投王牌顾清寒静静停下脚步。',
      },
      {
        speaker: 'r02_shiratori',
        side: 'right',
        text: '你就是近期传闻颇多的黑马？恕我直言，挥棒再快，打不到好球带边角也只是徒劳。',
      },
      {
        speaker: 'protagonist',
        side: 'left',
        text: '那就球场上见真章！你的消失滑球，我们会亲手敲碎它！',
      },
      {
        speaker: 'r02_shiratori',
        side: 'right',
        text: '令人敬佩的勇气。请让我看看，你们能否从我手里拿到哪怕一分。',
      },
    ],
    winLines: [
      {
        speaker: 'r02_shiratori',
        side: 'right',
        text: '竟然真的攻破了我的外角滑球……看来，我低估了你们的执念。明年春天，我必将全力复仇。',
      },
    ],
    lossLines: [
      {
        speaker: 'protagonist',
        side: 'left',
        text: '好球带边缘的控球简直像手术刀一样精准……可恶，必须彻底打磨选球眼与反方向击球！',
      },
    ],
    reward: {
      points: { pitching: 25, tactics: 25 },
      reputation: 10,
    },
    rewardSummary: '投球/战术点各 +25，声望 +10，解锁宿敌【顾清寒】档案',
  },
  {
    id: 'm06_breakthrough_key',
    act: 2,
    order: 6,
    title: '破局之钥',
    subtitle: '高二 6 月 · 针对性觉醒特训',
    mood: 'summer',
    triggerType: 'monthly',
    triggerYear: 2,
    triggerMonth: 6,
    lines: [
      {
        speaker: 'manager_zhiqiu',
        side: 'right',
        text: '结合春季大赛的录像，我设计了“边角选球 + 反方向推打”特训菜单，配合秘制技能特饮事半功倍。',
      },
      {
        speaker: 'manager_yuzhi',
        side: 'right',
        text: '看台应援团也练出了全新节奏！就算面对四万人的全国总决赛嘘声，也绝对不会让你们心慌！',
      },
      {
        speaker: 'protagonist',
        side: 'left',
        text: '谢谢大家！今年夏天，不管是秦烈阳还是沈凌云，我们都要正面硬碰硬！',
      },
    ],
    reward: {
      consumables: { skill_steak_bento: 1 },
      teamExp: 120,
    },
    rewardSummary: '获赠【重炮牛排便当】×1，全员 EXP +120',
  },
  {
    id: 'm07_summer_clash',
    act: 2,
    order: 7,
    title: '盛夏宿命·岭南与帝王',
    subtitle: '高二 8 月 · 全国总决赛烈日决战',
    mood: 'summer',
    triggerType: 'monthly',
    triggerYear: 2,
    triggerMonth: 8,
    triggerSchoolIds: ['summer_dragon', 'summer_emperor'],
    featuredRivalIds: ['r03_kurosawa', 'r01_amagi'],
    unlockRivalIds: ['r03_kurosawa', 'r01_amagi'],
    lines: [
      {
        speaker: 'narrator',
        side: 'center',
        text: '八月蝉鸣震天，全国总决赛热浪翻涌。岭南霸主秦烈阳与燕园王者沈凌云同时注视着主角队的入场通道。',
      },
      {
        speaker: 'r03_kurosawa',
        side: 'right',
        text: '哈哈，真的杀到这里来了啊！要是敢在我之前输掉，我可饶不了你！',
      },
      {
        speaker: 'r01_amagi',
        side: 'right',
        text: '球速已经突破 160 公里。若你能穿过广州岭南执信的炮火站到决赛，我便用全力迎接你。',
      },
      {
        speaker: 'protagonist',
        side: 'left',
        text: '好啊！不管是谁挡在前面，这一整个夏天的胜利，我们全都要拿下！',
      },
    ],
    winLines: [
      {
        speaker: 'r01_amagi',
        side: 'right',
        text: '……全联盟都被你们震动了。明年高三最后一夏，我会赌上帝王全部荣耀向你复仇！',
      },
    ],
    lossLines: [
      {
        speaker: 'r03_kurosawa',
        side: 'right',
        text: '别低头啊笨蛋！还有最后一个高三夏天——我等着你变强到连我也挡不住的那一天！',
      },
    ],
    reward: {
      reputation: 18,
      protagonistGrowthPoints: 5,
    },
    rewardSummary: '声望 +18，主角自由成长点 +5',
  },
  {
    id: 'm08_autumn_captain',
    act: 2,
    order: 8,
    title: '金秋接棒·新任主心骨',
    subtitle: '高三 9 月 · 迈向最后的学年',
    mood: 'sunset',
    triggerType: 'monthly',
    triggerYear: 3,
    triggerMonth: 9,
    lines: [
      {
        speaker: 'narrator',
        side: 'center',
        text: '十月红叶飘落，前辈们把守护了两年的球衣与信念正式交托给主角这一代。',
      },
      {
        speaker: 'manager_xiaoxia',
        side: 'right',
        text: '这是我们三人亲手绣了学院徽章的队长护腕！接下来的一年，大家都要靠你带领冲向顶点了。',
      },
      {
        speaker: 'protagonist',
        side: 'left',
        text: '交给我吧！剩下的最后一年，不留任何遗憾——目标春夏连霸！',
      },
    ],
    reward: {
      funds: 800,
      fatigueRecover: 25,
      teamExp: 100,
    },
    rewardSummary: '资金 +800，全员疲劳 -25%，全员 EXP +100',
  },

  // ==================== 第三幕：高三 ====================
  {
    id: 'm09_final_spring',
    act: 3,
    order: 9,
    title: '最后的春天·击碎神话',
    subtitle: '高三 5 月 · 全国春季锦标赛宿命终章',
    mood: 'sakura',
    triggerType: 'monthly',
    triggerYear: 3,
    triggerMonth: 5,
    triggerSchoolIds: ['spring_king'],
    featuredRivalIds: ['r02_shiratori'],
    lines: [
      {
        speaker: 'r02_shiratori',
        side: 'right',
        text: '这是我们高中最后的全国春季锦标赛。我为你打磨了一整年最极致的消失滑球——请全力挥棒。',
      },
      {
        speaker: 'protagonist',
        side: 'left',
        text: '顾清寒，这一年我们每一天都在想着怎么打中你的球。今天，就让冰原融化吧！',
      },
      {
        speaker: 'manager_zhiqiu',
        side: 'left',
        text: '选球眼和配球预判已经就绪，全员按战术执行——拿下最后的春天！',
      },
    ],
    winLines: [
      {
        speaker: 'r02_shiratori',
        side: 'right',
        text: '（摘帽微笑）完美的反方向安打……是我输了。带着这份锐气，夏天去征服北京的帝王吧。',
      },
    ],
    lossLines: [
      {
        speaker: 'r02_shiratori',
        side: 'right',
        text: '你们已成长为最令人敬畏的对手。别停下脚步，夏天的全国总决赛才是最终舞台。',
      },
    ],
    reward: {
      consumables: { rarity_sr_feast: 1 },
      reputation: 30,
      badgeTitle: '冰原破壁者',
    },
    rewardSummary: '获赠【黄金晋升特餐】×1，声望 +30，纪念徽章【冰原破壁者】',
  },
  {
    id: 'm10_tactician_gift',
    act: 3,
    order: 10,
    title: '全国夏季总决赛前夜·棋手的赠礼',
    subtitle: '高三 6 月 · 棋逢对手的托付',
    mood: 'sunset',
    triggerType: 'monthly',
    triggerYear: 3,
    triggerMonth: 6,
    featuredRivalIds: ['r04_mikage'],
    lines: [
      {
        speaker: 'narrator',
        side: 'center',
        text: '盛夏出征前夕，夕阳拉长了球场铁丝网的影子。谢知行将一本写满红蓝批注的笔记递了过来。',
      },
      {
        speaker: 'r04_mikage',
        side: 'right',
        text: '这里面记录着广州岭南执信打线的习性与北京燕园附中沈凌云 161km/h 速球的配球规律。蓉城七中没能走完的路，交给你了。',
      },
      {
        speaker: 'protagonist',
        side: 'left',
        text: '谢知行……这份笔记太沉重了。我一定不会辜负蓉城七中和你的期待！',
      },
      {
        speaker: 'r04_mikage',
        side: 'right',
        text: '（推了推眼镜轻笑）别误会，我只是想亲眼验证——热血究竟能不能把我的数据模型掀翻在全国总决赛决赛。',
      },
    ],
    reward: {
      points: { batting: 35, pitching: 35, stamina: 35, tactics: 35 },
      teamExp: 200,
    },
    rewardSummary: '四维训练点数各 +35，全员 EXP +200',
  },
  {
    id: 'm11_ultimate_koshien',
    act: 3,
    order: 11,
    title: '宿命连战·青梅与帝王',
    subtitle: '高三 7 月 · 盛夏决战誓师',
    mood: 'summer',
    triggerType: 'monthly',
    triggerYear: 3,
    triggerMonth: 7,
    triggerSchoolIds: ['summer_dragon', 'summer_emperor'],
    featuredRivalIds: ['r03_kurosawa', 'r01_amagi'],
    lines: [
      {
        speaker: 'narrator',
        side: 'center',
        text: '高三最后的盛夏全国夏季总决赛。四万名观众的欢呼如雷贯耳，所有宿命在这一月迎来最终清算。',
      },
      {
        speaker: 'r03_kurosawa',
        side: 'right',
        text: '喂！不管谁赢，今天我们都要把这三年积攒的所有怒火与热血，全部打在这片黑土上！',
      },
      {
        speaker: 'r01_amagi',
        side: 'right',
        text: '我等这一天等了整整三年。161 公里全力解放——来吧，赌上高中棒球最高王座的终极一战！',
      },
      {
        speaker: 'protagonist',
        side: 'left',
        text: '三年苦练，就是为了此刻！全员上场——把我们的青春轰向天空！',
      },
    ],
    winLines: [
      {
        speaker: 'r03_kurosawa',
        side: 'right',
        text: '（碰拳大笑）输给你这家伙我心服口服！初中的约定，你替我们实现了啊！',
      },
      {
        speaker: 'r01_amagi',
        side: 'right',
        text: '全国第一的王座归你了。但故事还没结束——职棒赛场，我必将亲手夺回一切！',
      },
    ],
    lossLines: [
      {
        speaker: 'manager_xiaoxia',
        side: 'left',
        text: '大家已经拼尽最后一丝力气了……能和沈凌云、秦烈阳打出这样的名局，我们的夏天已经无怨无悔！',
      },
    ],
    reward: {
      reputation: 45,
      protagonistGrowthPoints: 8,
      badgeTitle: '全国总决赛宿命传奇',
    },
    rewardSummary: '声望 +45，主角自由成长点 +8，纪念徽章【全国总决赛宿命传奇】',
  },
  {
    id: 'm12_sunset_homerun',
    act: 3,
    order: 12,
    title: '夕阳下的全垒打',
    subtitle: '高三 8 月 · 盛夏终局与崭新起点',
    mood: 'sunset',
    triggerType: 'monthly',
    triggerYear: 3,
    triggerMonth: 8,
    featuredRivalIds: ['r01_amagi', 'r02_shiratori', 'r03_kurosawa', 'r04_mikage'],
    lines: [
      {
        speaker: 'narrator',
        side: 'center',
        text: '毕业前夕的黄昏球场，晚风送来四封来自全国各地的致意——沈凌云的职棒战书、顾清寒的明信片、谢知行的球探寄语，还有校门口喊着“再打一球”的秦烈阳。',
      },
      {
        speaker: 'r03_kurosawa',
        side: 'right',
        text: '愣着干嘛！趁太阳还没落山，接我这高中最后一记打击练习啊！',
      },
      {
        speaker: 'manager_yuzhi',
        side: 'left',
        text: '这三年有泪水、有逆转、还有这群一辈子的对手和伙伴……真是全世界最棒的青春！',
      },
      {
        speaker: 'protagonist',
        side: 'left',
        text: '挥出的每一棒都不会白费。谢谢你们——属于我们的全垒打，永远不会落幕！',
      },
    ],
    reward: {
      funds: 1000,
      reputation: 30,
      badgeTitle: '青春不朽',
    },
    rewardSummary: '毕业纪念资金 +1000，声望 +30，解锁多周目宿命传承',
  },
];

export const STORY_NODE_MAP: Record<string, StoryNodeDef> = Object.fromEntries(
  STORY_NODES.map((n) => [n.id, n])
);
