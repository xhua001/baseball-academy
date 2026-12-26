import type { DateLocationId, HeroineExpression, HeroineId } from '../engine/types';

export const HEROINE_IDS: HeroineId[] = ['xiaoxia', 'zhiqiu', 'shuyao', 'wen_zhixia', 'lu_zhaoning'];
export const EXPRESSIONS: HeroineExpression[] = ['normal', 'happy', 'blush', 'surprised', 'tearful'];

interface HeroineProfile {
  name: string;
  title: string;
  bio: string;
  color: string;
  outfit: string;
  cheer: string;
  perk: string;
}

export const HEROINES: Record<HeroineId, HeroineProfile> = {
  xiaoxia: {
    name: '林小夏', title: '申江棒球部 · 元气青梅经理', color: '#FF8A3D',
    bio: '从小在河堤陪你练传接球。听脚步就知道谁该歇一歇，冰桶里永远多备一瓶柠檬汽水。最近偷偷练习用左手写字，好给全队签毕业留言。',
    outfit: '柠檬黄应援马甲', cheer: '呼吸，抬头！小夏在这里接你回本垒！', perk: '训练体力恢复',
  },
  zhiqiu: {
    name: '苏知秋', title: '申江棒球部 · 战术分析官', color: '#4A90E2',
    bio: '黑框眼镜，年级第一。蓝皮手账里藏着每一位对手的配球习惯。喜欢靠窗喝红茶，听雨点打在玻璃上的声音猜下一球。',
    outfit: '晴空蓝战术夹克', cheer: '这一球，按你看见的打。我信你。', perk: '比赛战术成功率',
  },
  shuyao: {
    name: '白书瑶', title: '申江棒球部 · 赞助顾问', color: '#B967FF',
    bio: '白家最年轻的谈判高手，谈下整片看台面不改色，独自去小店买球票却要在门外演练三次。擅长烤千层，第一块总有点焦。',
    outfit: '星光缎带应援裙', cheer: '看左外野！第一排那个喊破音的人是我！', perk: '赞助谈判基础筹码',
  },
  wen_zhixia: {
    name: '温知夏', title: '《青春体坛》高校特约女记者', color: '#2EC4B6',
    bio: '住在弄堂隔壁的青梅竹马，小时候总让你喊她姐姐。胸前挂着银色单反，口袋里揣着薄荷糖。校刊暗房的钥匙只借给守得住秘密的人。',
    outfit: '薄荷绿外拍背心', cheer: '别看镜头，朝前跑！这一页我来替你留着！', perk: '校外拉票人气与领队探险声望',
  },
  lu_zhaoning: {
    name: '陆昭宁', title: '京华附中 · 首席经理', color: '#E63946',
    bio: '名门陆家的大小姐，京华附中客队席上最冷静的人。习惯用折扇指挥守备，赛后却会亲手把散开的球线一针针缝好。',
    outfit: '绯红丝带礼服外套', cheer: '堂堂正正地来，让我看到你最好的那一球。', perk: '联合合宿特训经验',
  },
};

export const LOCATIONS: {
  id: DateLocationId;
  name: string;
  preferred: HeroineId[];
  bg: string;
  description: string;
}[] = [
  { id: 'wutong_cafe', name: '梧桐老街咖啡馆', preferred: ['wen_zhixia', 'zhiqiu'], bg: 'v4_bg_wutong_cafe', description: '午后靠窗的双人座，树影在桌上慢慢走。' },
  { id: 'riverside_walk', name: '滨江滑板与江风步道', preferred: ['xiaoxia'], bg: 'v4_bg_riverside_sunset', description: '踩上滑板，和轮渡比比谁先追到落日。' },
  { id: 'nanjing_west_shop', name: '南京西路棒球潮玩店', preferred: [], bg: 'v4_bg_wutong_cafe', description: '挑一对迷你手套挂件，初次同行还送限定徽章。' },
  { id: 'bund_clocktower', name: '外滩钟楼观景台', preferred: ['lu_zhaoning', 'shuyao'], bg: 'v4_bg_bund_night', description: '等第一声钟响，看浦东的灯光落进江心。' },
  { id: 'school_rooftop', name: '校园顶楼天台', preferred: [], bg: 'v4_bg_riverside_sunset', description: '夕阳把铁丝网染成金色。这里的话只说给彼此听。' },
  { id: 'chenghuang_festival', name: '城隍庙夏夜灯会', preferred: [], bg: 'v4_bg_summer_festival', description: '七八月的九曲桥，数一数水里有几盏兔子灯。' },
];

export const GIFTS: { id: string; name: string; preferred: HeroineId; cost: number }[] = [
  { id: 'lemon_charm', name: '玻璃柠檬挂件', preferred: 'xiaoxia', cost: 150 },
  { id: 'score_stamp', name: '好球带手账章', preferred: 'zhiqiu', cost: 180 },
  { id: 'ticket_album', name: '烫银票根册', preferred: 'shuyao', cost: 220 },
  { id: 'camera_strap', name: '薄荷色相机背带', preferred: 'wen_zhixia', cost: 200 },
  { id: 'fan_tassel', name: '红丝线扇坠', preferred: 'lu_zhaoning', cost: 180 },
  { id: 'honey_jar', name: '洋槐花蜂蜜', preferred: 'xiaoxia', cost: 120 },
  { id: 'tea_tin', name: '桂花红茶', preferred: 'zhiqiu', cost: 150 },
  { id: 'cake_fork', name: '星星甜点叉', preferred: 'shuyao', cost: 160 },
  { id: 'film_roll', name: '日光彩色胶卷', preferred: 'wen_zhixia', cost: 130 },
  { id: 'sewing_kit', name: '皮革缝球针线盒', preferred: 'lu_zhaoning', cost: 140 },
];

export interface HeroineLine {
  text: string;
  expression: HeroineExpression;
  speaker?: 'me' | 'narrator';
}

export interface ChapterChoice {
  text: string;
  heartbeat: number;
  bond: number;
  reply: HeroineLine;
}

export interface Chapter {
  title: string;
  lines: HeroineLine[];
  choices: ChapterChoice[];
  love?: HeroineLine[];
  partners?: HeroineLine[];
}

const say = (expression: HeroineExpression, text: string): HeroineLine => ({ expression, text });
const scene = (text: string, expression: HeroineExpression = 'normal'): HeroineLine =>
  ({ speaker: 'narrator', text, expression });
const me = (text: string, expression: HeroineExpression = 'normal'): HeroineLine =>
  ({ speaker: 'me', text, expression });
const choose = (text: string, heartbeat: number, bond: 0 | 1, reply: HeroineLine): ChapterChoice =>
  ({ text, heartbeat, bond, reply });

export const CHAPTERS: Record<HeroineId, Chapter[]> = {
  xiaoxia: [
    {
      title: '停在九十九的挥棒',
      lines: [
        scene('第一天加练。球棒刚举起来，一只黄色喇叭横在了我面前。'),
        say('normal', '九十九。收工！监督也得听经理的话。'),
        me('小时候说好每天一百下，差一下你都要拉我回河堤。'),
        say('surprised', '你还记得？那你听，刚才第九十九下，右脚拖地啦。'),
        say('happy', '现在换个规矩。我要让你们每个人明天都能好好走进球场！'),
      ],
      choices: [
        choose('那第一百下，明早陪我补吧。', 10, 1, say('blush', '六点河堤见！可别像小时候那样，要我上楼掀被子。')),
        choose('好，今晚就把休息表排出来。', 3, 0, say('happy', '先喝水！表格的事，交给本经理。')),
      ],
    },
    {
      title: '多出来的一格',
      lines: [
        scene('整理冰桶时，我发现一排手写的名字。最后一格贴着三年后的日期。'),
        me('这瓶汽水要存到毕业？'),
        say('surprised', '别拔标签！我每周都会换新的啦。'),
        say('tearful', '初中散伙那天，大家都说下周河堤见。结果我一个人坐到天黑，冰化了一桶。'),
        say('normal', '留一格给毕业以后，感觉就还有人会回来拿。傻不傻？'),
      ],
      choices: [
        choose('毕业那天，我们办场全队聚会。', 4, 0, say('happy', '那我要早点订个大蛋糕，每个人都有一颗草莓！')),
        choose('给我支笔。我在这一格签收。', 12, 1, say('blush', '得写上时间地点。写好啦？那就不准耍赖了。')),
      ],
    },
    {
      title: '江风里的一声短哨',
      lines: [
        scene('合宿最后一场练习赛，我漏接了再见球。雨停时，小夏还坐在滨江长廊里。'),
        say('normal', '喇叭摔裂了。你扑出去的时候，我跑得比球还快。'),
        me('怪不得最后我什么都没听见。'),
        say('tearful', '我想喊你别再爬起来了。可我是负责喊加油的呀，怎么能这么想？'),
        scene('她把喇叭倒过来。积水流进江边的草里，一只小小的口哨掉在我掌心。', 'tearful'),
        say('tearful', '如果明天你又摔倒，我该喊什么？'),
      ],
      choices: [
        choose('喊暂停。我们一起看看伤势。', 11, 1, say('happy', '那我得抢在裁判前面举手！')),
        choose('吹一声哨吧。我就知道你在等我。', 22, 1, say('blush', '嘘——听清了？以后再远，这一声也只给你。')),
        choose('把喇叭给我，明天保证修好。', 2, 0, say('normal', '胶带在包里。裂口那边有点扎手，你慢一点。')),
      ],
    },
    {
      title: '看台上的暗号',
      lines: [
        scene('迎战全国强队的动员会上，柠檬黄的应援马甲在第一排晃个不停。'),
        say('happy', '看！我给喇叭贴了一圈反光条，坐到最后一排也能找到我！'),
        me('要是人太多，哨声被盖住呢？'),
        say('blush', '那就约个看得见的暗号。你比给我看，我就知道你没逞强。'),
      ],
      choices: [
        choose('拍两下胸口，跟小时候接球一样。', 12, 1, say('happy', HEROINES.xiaoxia.cheer)),
        choose('举一下手套，全队一起用。', 5, 0, say('happy', '看到九只手套一起举起来，我一定比谁都神气！')),
      ],
    },
    {
      title: '签收人，请到天台',
      lines: [
        scene('毕业典礼散场，天台的铁门背后传来一声短哨。夕阳把两瓶汽水照得透亮。'),
        say('happy', '最后一格，今天到期。快拿好，别把气放跑了。'),
        me('明天河堤见？我还欠你一次挥棒。'),
        say('tearful', '我把那张标签撕下来的时候，手一直在抖。原来你真的记得。'),
      ],
      choices: [],
      love: [
        say('blush', '我喜欢你。明天见面，能不能换我当你的女朋友？'),
        me('今天就开始吧。第一件事，送你回家。', 'blush'),
        scene('汽水盖叮地撞在一起。她用左手在标签背后写了一行歪歪扭扭的字。', 'happy'),
        say('happy', '致我的第一百下：每天都可以来找我补，期限是永远。'),
        scene('大学联赛首战，外野传来一声短哨。我拍了拍胸口，朝那片柠檬黄跑去。', 'happy'),
      ],
      partners: [
        say('happy', '那你负责带球，我负责叫人。就算只来两个，传接球也够啦！'),
        scene('第二天清晨，河堤上摆了整整九瓶汽水。第十个赶来的人只好跟我分一瓶。', 'happy'),
        say('happy', '老搭档，大学放假也照旧！下次记得带大一号的冰桶！'),
      ],
    },
  ],
  zhiqiu: [
    {
      title: '红笔圈出的坏球',
      lines: [
        scene('战术室门口贴着一页击球分布图。我最得意的三支安打全被红笔圈了起来。'),
        me('三支都算失误？苏同学，你的标准也太高了。'),
        say('surprised', '红圈标的是预测失败。失败的人是我。'),
        say('normal', '外角低球，你平时十次会放掉九次。这三次，为什么挥棒？'),
        me('捕手往外挪的时候，我听到了鞋钉声。'),
        say('happy', '原来录像里缺了一条音轨。下次复盘，你可以坐我旁边吗？'),
      ],
      choices: [
        choose('我把听见的都录下来给你。', 3, 0, say('normal', '谢谢。文件请按局数编号，方便比对。')),
        choose('现在就坐吧。你还漏了一种声音。', 11, 1, say('blush', '翻笔记的声音？我每次紧张就会翻页……这也听得见？')),
      ],
    },
    {
      title: '周三空白',
      lines: [
        scene('周三的图书馆。知秋用修正带盖掉课表上的“战术会”，纸薄得透出窗外的光。'),
        say('normal', '家里替我报了周三的竞赛班。说升学材料里，棒球只占一行。'),
        me('那你想在这一行写什么？'),
        say('tearful', '想写一场完整的比赛。包括第六局因雨暂停的十七分钟，大家蹲在棚下听我讲暗号。'),
        say('blush', '可我连一句“我想去球场”都还没说出口。'),
      ],
      choices: [
        choose('拿我练习吧。我先扮演最难说服的人。', 12, 1, say('happy', '请家长先把嘴角放下来。你这样，我也会忍不住笑的。')),
        choose('我把会议纪要留给你。', 4, 0, say('normal', '好。躲雨的那段也请写上，哪怕只有一行。')),
      ],
    },
    {
      title: '被雨洇开的第六局',
      lines: [
        scene('梧桐街的咖啡馆快打烊了。蓝皮手账摊在台灯下，一行数字被雨水洇成了海。'),
        say('normal', '第六局，我建议你短打。你照做了，我们却被抓了双杀。'),
        me('你从散场到现在，一直在算那一球？'),
        say('tearful', '我好不容易争取到每周三都能来。要是我来了反而害大家输呢？'),
        scene('她摘下眼镜。热茶的白雾已经散了，镜片上却又多了一滴水。', 'tearful'),
        say('tearful', '如果重来一次，你还会看我给的暗号吗？'),
      ],
      choices: [
        choose('会。那一球是我们一起选的，复盘也一起。', 22, 1, say('blush', '那把椅子搬过来吧。这本手账从今天起，要写两个人的名字了。')),
        choose('先去找录像，再算一次成功率。', 3, 0, say('normal', '我有备份。等这页纸干了，我们从第五局看起。')),
        choose('会。我也会把场上的变化喊给你听。', 12, 1, say('happy', '正好，你来补上我这里缺的那条音轨。')),
      ],
    },
    {
      title: '最后一页的留白',
      lines: [
        scene('全国赛备战室里，知秋穿着新夹克，递给我一本比砖头还厚的对手报告。'),
        say('happy', '四十七种配球，两百一十个样本。抽查哪一页？'),
        me('最后一页。怎么一个字也没有？'),
        say('blush', '那里有个预测，得等毕业以后才能验证。暂时保密。'),
        say('normal', '至于明天，假如现场和表格不一致……'),
      ],
      choices: [
        choose('我先叫暂停，我们再商量。', 4, 0, say('normal', '嗯。记得给下一局留一次暂停。')),
        choose('我看球，你看我。', 11, 1, say('happy', HEROINES.zhiqiu.cheer)),
      ],
    },
    {
      title: '置信度以外',
      lines: [
        scene('毕业夜，球场只剩一排灯。知秋把蓝皮手账翻到最后，递来一支钢笔。'),
        say('normal', '预测题。三年后，周三的晚上七点，我们会在哪里？'),
        me('条件太少。可以先告诉我你的答案吗？'),
        say('blush', '答案我改过十一次。第十二次，决定直接问你。'),
      ],
      choices: [],
      love: [
        say('blush', '我想和你约会。每个周三都好，哪怕只去楼下吃碗面。你愿意吗？'),
        me('愿意。第一个周三，梧桐街靠窗那桌。', 'happy'),
        say('tearful', '给未来的我们：如果意见不合，就把两把椅子搬到一起，从头看一遍。'),
        scene('三年后，大学球场外的面馆。她把两双筷子摆在桌子同一侧，在手账最后一页打了个勾。', 'happy'),
      ],
      partners: [
        say('happy', '我去读体育统计。周三七点，可以请你做我的第一位场上观察员吗？'),
        me('成交。录音文件照旧，按局数编号。', 'happy'),
        scene('大学第一学期，知秋寄来一篇署着我们两人名字的论文。致谢里写着“感谢那十七分钟的雨”。', 'happy'),
      ],
    },
  ],
  shuyao: [
    {
      title: '请把姓氏遮起来',
      lines: [
        scene('器材室里堆满了印着白家商标的空纸箱。书瑶正拿一把小刀，把商标一个个裁下来。'),
        me('赞助撤回了？那这批手套……'),
        say('surprised', '手套好好地在架子上呢！纸箱借我做看台上的加油牌。'),
        say('normal', '赞助席已经够多白家的名字了。我想让第一次上场的替补也能看见自己的名字。'),
        say('blush', '不过我写的毛笔字，可能要离远一点才认得出。'),
      ],
      choices: [
        choose('我来描边。也做一块写“书瑶”的。', 11, 1, say('blush', '那块做小一点。能在你的位置看清就够了。')),
        choose('我去借台打印机。', 3, 0, say('happy', '那我来排版！每个人都要用一样大的字。')),
      ],
    },
    {
      title: '排在队尾的大小姐',
      lines: [
        scene('售票亭外，书瑶走到窗口，又红着脸退回队尾。这已经是第三次了。'),
        say('surprised', '你都看见了？咳，我在调查散客平均排队时间。'),
        me('从刚才起，散客就只有你一个。'),
        say('blush', '家里看比赛总走贵宾通道。我想用自己卖甜点赚的钱买两张票，结果一开口就说成“这一排”。'),
        say('normal', '坐在普通席上，大家会跟我一起喊吗？'),
      ],
      choices: [
        choose('找个鼓手旁边的位子，跟着节拍喊。', 4, 0, say('happy', '不错！那我要挑鼓声最响的那一排。')),
        choose('请问白同学，第二张票有主人了吗？', 12, 1, say('blush', '刚刚有了。先生请稍等，我这就去窗口……别笑！')),
      ],
    },
    {
      title: '雨棚下的两张票',
      lines: [
        scene('外滩钟楼下，书瑶握着两张皱巴巴的票。身后的江面被夜雨敲得一片模糊。'),
        say('normal', '刚才的赞助晚宴，我提前走了。有人说，给球队买一套新球具，就该换个先发名额。'),
        me('所以你把合同带回来了？'),
        say('tearful', '我撕了。新球具也没了。明天大家问起来，我要怎么说？'),
        scene('一阵风把票角吹进她手心。她赶紧松开手，一点点把折痕抚平。', 'tearful'),
        say('tearful', '要是连赞助都谈不下来，我还可以坐在你们那边吗？'),
      ],
      choices: [
        choose('明天一起找愿意公平合作的店家。', 12, 1, say('happy', '街口那家修手套的老店！老板还欠我一次试吃评价。')),
        choose('先把这场雨躲过去吧。', 2, 0, say('normal', '嗯。借你的外套挡一挡，别再让票淋湿了。')),
        choose('当然。你旁边那张票，还肯给我吗？', 22, 1, say('tearful', '给。拿好……这次我只买了两个座位，谁都不许走。')),
      ],
    },
    {
      title: '第一排，零号席',
      lines: [
        scene('全国赛前的应援排练。书瑶系上星光缎带，把新做的加油牌高高举过头顶。'),
        say('happy', '这回有十一家小店一起赞助。修手套的爷爷只提了一个要求，让他敲鼓！'),
        me('那你坐哪儿？名单上怎么没你？'),
        say('blush', '第一排的过道边，领喊的位置。我试了半天，声音一大就走调。'),
      ],
      choices: [
        choose('让我先听听。明天我就认这个声音。', 12, 1, say('happy', HEROINES.shuyao.cheer)),
        choose('把扩音器调高两格，省点力。', 4, 0, say('happy', '那你先往后站。三、二、一，申江必胜！')),
      ],
    },
    {
      title: '一份只有两行的合约',
      lines: [
        scene('毕业那晚，陆家嘴江畔亮起第一朵烟花。书瑶把装着两张旧球票的信封放在栏杆上。'),
        say('normal', '白书瑶的最后一次高中谈判。标的是今后所有赛季，期限嘛……'),
        me('先让我看看条款。'),
        say('blush', '两行。第一行是，不管比赛输赢，散场以后都一起走。'),
      ],
      choices: [],
      love: [
        say('blush', '第二行，允许我以女朋友的身份，做你终身专属的头号球迷。'),
        me('我要加一条。你上场谈判的时候，头号球迷的位置归我。', 'happy'),
        say('tearful', '致我的签约人：随信附赠一颗星星。请把它系在队帽上，这样我总能找到你。'),
        scene('职棒新人发布会，记者问起帽檐上褪色的星光缎带。我指了指台下第一排，她正拼命把加油牌藏到身后。', 'blush'),
      ],
      partners: [
        say('happy', '第二行，每年留两个座位，请第一次来看球的小朋友入场。我们合伙，怎么样？'),
        me('签了。入场时还送一块手写加油牌。', 'happy'),
        scene('大学第二年，我们的公益看台坐满了三排。书瑶的字依旧得站远些看，孩子们却都舍不得扔。', 'happy'),
      ],
    },
  ],
  wen_zhixia: [
    {
      title: '镜头外的半颗糖',
      lines: [
        scene('一颗界外球直冲记者席。举着单反的女孩突然蹲下，捡起了一颗滚落的薄荷糖。'),
        me('温知夏！要是砸坏了相机，你打算拿什么交稿？'),
        say('surprised', '哟，搬出弄堂才几年，连声姐姐都不喊啦？'),
        say('happy', '《青春体坛》新任高校特约记者，来跟拍你们的高中赛季。先说好，邻居也没有头版优待。'),
        say('normal', '正式采访第一问。小时候输球就躲去楼梯间的那个小孩，现在还会躲吗？'),
      ],
      choices: [
        choose('还会。那半颗糖还给我留着吗？', 11, 1, say('blush', '现在买得起整颗啦。喏，手伸出来。')),
        choose('采访请从今天的打序问起。', 3, 0, say('happy', '还挺专业。那请解释一下，为什么把快腿往后调了两棒？')),
      ],
    },
    {
      title: '暗房里的空椅子',
      lines: [
        scene('校刊暗房亮着红灯。晾衣绳上挂着一排旧弄堂的照片，每张照片边缘都有一把空竹椅。'),
        say('happy', '翻到小时候那卷底片了。看，你爸用晾衣竿给你比好球带呢。'),
        me('我们拍了这么多，怎么一张都没你？'),
        say('normal', '竹椅是我的位置。每次按下快门，等我跑回去，大家早散啦。'),
        say('blush', '拍久了倒也习惯。就是偶尔想知道，你们还记不记得当时我也在。'),
      ],
      choices: [
        choose('在每张照片背面签上你的名字吧。', 5, 0, say('happy', '摄影，温知夏。嗯，印出来还挺像回事。')),
        choose('记得。那天你坐在椅背上，摔破了膝盖。', 12, 1, say('surprised', '连这个都记得！难怪第二天有人偷偷把椅脚钉牢了。')),
      ],
    },
    {
      title: '没有刊出的头版',
      lines: [
        scene('失利那晚，梧桐街末班车早已开走。知夏站在站棚下，银色相机的镜头垂向积水。'),
        say('normal', '编辑选中了你蹲在休息席哭的那张。说读者终于能看见王牌脆弱的一面。'),
        me('你特地在这里等我，就是为了问能不能发？'),
        say('tearful', '我已经撤下来了。你看着我那一刻，我明明答应过，会先把糖递给你。'),
        scene('她松开攥紧的手，糖纸的锯齿在掌心留了一圈小小的红印。', 'tearful'),
        say('tearful', '你还愿意让我站在场边吗？'),
      ],
      choices: [
        choose('下次拍之前，先问我一声。', 10, 1, say('normal', '约好了。你摇头，我就收相机。')),
        choose('愿意。现在糖分我一半，伞分你一半。', 22, 1, say('tearful', '这伞怎么还和小时候一样小啊……靠过来一点，别又淋湿右肩。')),
        choose('给编辑换张全队鞠躬的吧。', 2, 0, say('normal', '那张每个人都在。我回去再问问大家的意见。')),
      ],
    },
    {
      title: '十秒以后，跑！',
      lines: [
        scene('全国赛出发前，知夏穿着薄荷绿背心，把三脚架架在大巴车前。'),
        say('happy', '全体往中间挤！今天新买的快门线终于能派上……咦？'),
        me('线太短了。用十秒自拍，来得及吗？'),
        say('blush', '我跑得慢。要是我没赶上，你们就保持这个姿势再来一次哦。'),
      ],
      choices: [
        choose('我去按。你站好，这次换我跑向你。', 12, 1, say('happy', HEROINES.wen_zhixia.cheer)),
        choose('把架子挪近一点，大家蹲成两排。', 4, 0, say('happy', '好主意！后排那几个，别偷偷在我头顶比兔耳朵！')),
      ],
    },
    {
      title: '第三十七张底片',
      lines: [
        scene('毕业后的第一场雨刚停。老洋房前的长椅还湿着，知夏铺开一张印有我们合照的旧报纸。'),
        say('happy', '三年，每个月洗一张，刚好装满一卷。送你的随身暗房。'),
        me('后面怎么还多了一页？'),
        say('blush', '有些胶卷装得紧，最后还能多拍一张。我一直舍不得按。'),
      ],
      choices: [],
      love: [
        say('blush', '我喜欢你很久了。第三十七张，能拍一张我们第一次约会的照片吗？'),
        me('能。坐过来，这回我们一起按。', 'happy'),
        say('tearful', '给照片里的你：万一哪天忘了我有多喜欢你，去看玻璃窗里，我望着你的倒影。'),
        scene('上大学后，我们在那条街办了第一次双人摄影展。压轴的照片里，两个脑袋凑得太近，刚好挡住了半个镜头。', 'happy'),
      ],
      partners: [
        say('happy', '我想拍你当小教练的样子。弄堂里有一群孩子，还等着咱俩教他们打球呢。'),
        me('那就约在暑假。第三十七张，记得给自己留个位子。', 'happy'),
        scene('大学第一个暑假，孩子们把竹椅搬到最前排。知夏坐在正中间，膝上抱着一桶崭新的棒球。', 'happy'),
      ],
    },
  ],
  lu_zhaoning: [
    {
      title: '越过白线的扇尖',
      lines: [
        scene('京华附中的首席经理用折扇压住我的球袋。她胸前的金色校徽在阳光下晃得刺眼。'),
        say('normal', '申江的，退后三步。你踩到我们这边了。'),
        me('连热身区也要分个胜负？'),
        say('surprised', '……低头。排水沟的盖子松了。你们的人都是这么走路的？'),
        scene('她抬起扇尖，白线上多了一道红色警示带。'),
        say('normal', '我要你们全员健康地上场。免得输了以后找借口。'),
      ],
      choices: [
        choose('我去通知场务。', 4, 0, say('normal', '顺便让他们检查三垒侧，那里也响。')),
        choose('借我半卷胶带。两边的路一起封。', 10, 1, say('blush', '拿去。贴直一点，我不想重做一遍。')),
      ],
    },
    {
      title: '败场用球',
      lines: [
        scene('客队休息室的门半开着。昭宁把红线穿过旧球皮，桌边摆着一列没有署名的奖牌。'),
        me('这颗球磨得连字都没了，为什么还要缝？'),
        say('normal', '我第一次带队输球，父亲让我把它扔了。京华的陈列柜只放赢回来的东西。'),
        say('tearful', '可那天，替补投手连投三局，一分也没丢。照这规矩，谁会记得他？'),
        say('surprised', '你听了多久？出去的时候把门带上。'),
      ],
      choices: [
        choose('等一下。那位投手叫什么？我想记住。', 12, 1, say('blush', '周原。原野的原。……你把门带上，坐里面听吧。')),
        choose('我把工具箱放在门口。', 3, 0, say('normal', '多谢。明天会把针一根不少地还你。')),
      ],
    },
    {
      title: '客队席没有观众',
      lines: [
        scene('两校练习被暴雨叫停。灯光下，昭宁把合起的折扇放在一颗新缝好的棒球旁。'),
        say('normal', '刚才我叫停了队内的加练。教练说，我这样心软，迟早要把首席的位置让出去。'),
        me('投手的手指已经磨破了。换我也会叫停。'),
        say('tearful', '我在他们面前一句都没辩。走到这儿，手却一直在抖。'),
        scene('棒球从长凳上滚下来。我弯腰接住，红色的线脚一针比一针密。', 'tearful'),
        say('tearful', '你是对手。看到我这副样子，应该很高兴吧？'),
      ],
      choices: [
        choose('是挺高兴。终于有人肯让那孩子休息。', 11, 1, say('happy', '你讲话还真是……下次先把后半句说了。')),
        choose('我保证今天的事不会传出去。', 3, 0, say('normal', '好。等雨小一点，你先走。')),
        choose('我坐这边。今晚客队席也有一个支持你的人。', 22, 1, say('blush', '那位观众，往里坐一点。屋檐漏水，你没发现吗？')),
      ],
    },
    {
      title: '一封公开的挑战书',
      lines: [
        scene('全国赛抽签结束，系着绯红丝带的昭宁把一封盖了京华校印的信递给我。'),
        say('normal', '公开练习邀请。伤员只做记录，双方都可以随时喊停。校方已经签字了。'),
        me('你把那天的决定写进规则了？'),
        say('happy', '嗯。他们问谁愿意第一个签名，我说我来。'),
        say('blush', '还有一个私人请求。决赛那晚，外滩钟楼见。输赢都来。'),
      ],
      choices: [
        choose('一言为定。那晚我们都把校徽摘下来。', 12, 1, say('happy', HEROINES.lu_zhaoning.cheer)),
        choose('好。带上那颗缝好的球吧。', 5, 0, say('normal', '当然。请你也带一颗值得留下的。')),
      ],
    },
    {
      title: '钟响以后，直呼其名',
      lines: [
        scene('毕业典礼后，我们回到决赛夜见过面的外滩露台。钟楼下，昭宁再次摘下那枚金色校徽。'),
        say('normal', '决赛那晚，钟声太响。最后一句话，你到底有没有听清？'),
        me('我只听见你第一次喊了我的名字。'),
        say('blush', '那这次，趁下一声钟响之前，听好。'),
      ],
      choices: [],
      love: [
        say('blush', '我喜欢你。以后在球场上做对手，走出球场，做我的恋人吧。'),
        me('好，昭宁。现在就从一起走下这段楼梯开始。', 'happy'),
        say('tearful', '致我的客队观众：那天我其实带了伞。没有打开，是想让雨下得久一些。'),
        scene('大学联赛散场，她在客队出口撑开一把大伞。天上没有一朵云，我还是很识趣地挤了进去。', 'happy'),
      ],
      partners: [
        say('happy', '下次交手，再来当一次我的对手吧。这回我会亲自带队。'),
        me('那我先预订一个客队席。我们还照老规矩，伤员只做记录。', 'happy'),
        scene('大学春季邀请赛，昭宁寄来一张门票。背面一行小字写着“留给京华第一位客队观众”。', 'happy'),
      ],
    },
  ],
};
