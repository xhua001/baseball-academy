import type { DateLocationId, HeroineId } from '../engine/types';

export const DATE_MODES = {
  chenghuang_festival: 'riddle', nanjing_west_shop: 'claw',
  wutong_cafe: 'quiz', riverside_walk: 'quiz', bund_clocktower: 'quiz', school_rooftop: 'quiz',
} as const satisfies Record<DateLocationId, 'riddle' | 'claw' | 'quiz'>;

function question(prompt: string, choices: [string, string, string], answer: 0 | 1 | 2) {
  return { prompt, choices, answer };
}

export const RIDDLES = [
  question('白衣红线，肚里藏芯，挨上一棒就飞上天。', ['棒球', '兔子灯', '投手板'], 0),
  question('我有五指却没有手，张口就把飞球收。', ['球帽', '球棒', '手套'], 2),
  question('三位跑者各守一垒，一棒出墙，几人回家？', ['三人', '四人', '两人'], 1),
  question('四个兄弟围成菱形，只有我长了五个角。', ['本垒板', '一垒包', '三垒包'], 0),
  question('面朝投手蹲在家，戴着面罩打暗号。', ['游击手', '捕手', '中外野手'], 1),
  question('一人挥棒两人出局，守方一气呵成的好戏。', ['盗垒', '牺牲触击', '双杀'], 2),
  question('一条玉带穿申城，浦东浦西隔水望。', ['黄浦江', '西湖', '苏州园林'], 0),
  question('两颗大球串云间，隔江与外滩相望。', ['外白渡桥', '东方明珠', '豫园'], 1),
  question('湖心亭前弯又弯，元宵走过满眼灯。', ['卢浦大桥', '南浦大桥', '九曲桥'], 2),
  question('小笼里面藏热汤，先开小窗再喝汤。', ['条头糕', '南翔小笼', '梨膏糖'], 1),
  question('弄堂深处一扇门，石头门框裹木门。', ['石库门', '蒙古包', '吊脚楼'], 0),
  question('外滩整点有歌声，抬头只见大钟面。', ['上海大剧院', '上海博物馆', '海关大楼'], 2),
];

export const QUIZZES: Record<HeroineId, ReturnType<typeof question>[]> = {
  xiaoxia: [
    question('训练完了，猜猜我给你冰了什么？', ['柠檬汽水', '桂花红茶', '拿铁'], 0),
    question('小时候咱俩最常去哪儿练传接球？', ['屋顶', '看台', '河堤'], 2),
    question('我最近偷偷练左手写字，是想做什么？', ['画战术图', '签毕业留言', '抄成绩单'], 1),
  ],
  zhiqiu: [
    question('那位左投的配球习惯，我记在哪儿？', ['票根背面', '蓝皮手账', '球帽帽檐'], 1),
    question('下雨天，陪我在窗边喝一杯什么？', ['可乐', '冰牛奶', '红茶'], 2),
    question('听雨点敲玻璃的时候，我总爱猜什么？', ['下一球的球种', '明天的气温', '校车到站时间'], 0),
  ],
  shuyao: [
    question('哪件小事会让我站在店门口演练三次？', ['谈赞助', '订球衣', '独自买球票'], 2),
    question('我烤的第一块总有点焦，你还记得是什么吗？', ['千层蛋糕', '曲奇', '苹果派'], 0),
    question('比赛时往哪儿看，能找到喊破音的我？', ['本垒后排', '左外野第一排', '右外野末排'], 1),
  ],
  wen_zhixia: [
    question('采访前我会从口袋里分你一颗什么？', ['话梅', '薄荷糖', '奶糖'], 1),
    question('冲回本垒的那一刻，我会用什么留住你？', ['银色单反', '录音笔', '素描本'], 0),
    question('保守秘密的人，能借走我哪儿的钥匙？', ['器材室', '广播站', '校刊暗房'], 2),
  ],
  lu_zhaoning: [
    question('客队席上的我用什么指挥守备？', ['折扇', '小旗', '手电筒'], 0),
    question('比赛结束后，我会把散了线的球怎么办？', ['换一颗', '留给教练', '亲手缝好'], 2),
    question('两校再次交手时，我最希望你怎么投？', ['故意让分', '全力以赴', '避开强打者'], 1),
  ],
};

export const WIN_REACTIONS = {
  xiaoxia: { expression: 'happy', text: '接住啦！这次换我把好运传给你！' },
  zhiqiu: { expression: 'blush', text: '这一次，连我的心思也被你读准了。' },
  shuyao: { expression: 'blush', text: '那就说好了，下场比赛，给你留我旁边的座位。' },
  wen_zhixia: { expression: 'happy', text: '别动！刚刚那个笑，我要洗两张。' },
  lu_zhaoning: { expression: 'blush', text: '扇子借我挡一下……不许笑。' },
} as const;
