import { getCoachTalentBonuses } from '../engine/coachTalentEngine';
import { audioEngine } from '../engine/audioEngine';
import { useEffect, useState, type CSSProperties } from 'react';
import type { DateLocationId, GameSettings, GameState, HeroineId } from '../engine/types';
import { CHAPTERS, GIFTS, HEROINES, HEROINE_IDS, LOCATIONS } from '../data/heroinesV4';
import {
  applyChapterChoice, chosenHeroine, dateRestriction, evaluateGraduationEndings, getHeroineActivePerks,
  giveHeroineGift, performDateAction, triggerHeroineChapter,
} from '../engine/romanceEngine';
import { confessionCg, dateCg } from '../data/romanceGallery';
import { GalgameStage, Portrait } from './GalgameStage';
import { StoryDialogModal, type PersonalScene } from './StoryDialogModal';
import { DateMinigamePanel } from './DateMinigamePanel';
import { applyDateMinigameResult } from '../engine/yearbookAndDateEngine';

const spots: Record<DateLocationId, [PersonalScene['weather'], string, string, string, string]> = {
  wutong_cafe: ['leaves', '在杯垫背面交换秘密', '我写的是，今天想再多坐一会儿。', '挑战拉花棒球', '这颗球的缝线都化了！快拍下来！'],
  riverside_walk: ['petals', '坐在堤边等轮渡', '你听，船笛和开赛的汽笛好像。', '滑到下一盏路灯', '拉住我的手，我们同时到终点！'],
  nanjing_west_shop: ['fireflies', '挑一对同款挂件', '你的挂在球袋上，我的就挂在这里。', '一起拆隐藏款', '数到三就拆哦！一、二……你偷看！'],
  bund_clocktower: ['fireworks', '一起听十二声钟响', '每响一声，我就许一个关于明年的愿望。', '抢拍亮灯的瞬间', '拍到啦！江面上有两颗小小的星星，是我们。'],
  school_rooftop: ['petals', '交换毕业后的愿望', '那我先说。我希望明年这时候，你还坐在我身旁。', '放飞纸飞机', '飞过了左外野！这算不算一支再见本垒打？'],
  chenghuang_festival: ['fireworks', '系上祈愿灯', '灯上写的字，等我们夺冠那天再告诉你。', '比一比谁套中的多', '赢的那只兔子灯送你，回家路上别走散了。'],
};
const extras: Record<HeroineId, string> = {
  xiaoxia: '合宿行动 +1', zhiqiu: '赛前侦察', shuyao: '锻造八折',
  wen_zhixia: '净胜 5 分登上头版', lu_zhaoning: '宿敌战士气保底与末局保护',
};
const preferredScene: Record<HeroineId, number> = {
  xiaoxia: 1, zhiqiu: 0, shuyao: 3, wen_zhixia: 0, lu_zhaoning: 3,
};

interface Props {
  state: GameState;
  settings: GameSettings;
  onSettings: (settings: GameSettings) => void;
  onChange: (state: GameState) => void;
  onClose: () => void;
}

export function DateHubModal({ state, settings, onSettings, onChange, onClose }: Props) {
  const [id, setId] = useState<HeroineId>(() => chosenHeroine(state) ??
    HEROINE_IDS.find(h => triggerHeroineChapter(state, h) === 5) ??
    HEROINE_IDS.find(h => triggerHeroineChapter(state, h)) ?? 'xiaoxia');
  const [gifts, setGifts] = useState(false);
  const [invitation, setInvitation] = useState<typeof LOCATIONS[number]>();
  const [notice, setNotice] = useState('');
  const [scene, setScene] = useState<{ story: PersonalScene; confession?: boolean; resolve: (choice: number) => GameState }>();
  const profile = HEROINES[id];
  const route = state.romance[id];
  const perk = getHeroineActivePerks(state, id);
  const act = triggerHeroineChapter(state, id);
  const free = state.freeDateState.actionsLeftThisMonth;
  const { monthlyFreeDates } = getCoachTalentBonuses(state);
  const spot = LOCATIONS[preferredScene[id]];
  const special = route.outfit === 'special';
  const ending = evaluateGraduationEndings(state).endings[id];

  useEffect(() => {
    audioEngine.startBgm(scene?.confession ? 'story' : 'date', !!scene);
  }, [scene]);

  function finish(next: GameState, label: string) {
    if (next === state) return;
    const after = next.romance[id];
    const pin = after.giftedIds.includes('limited_pin') && !route.giftedIds.includes('limited_pin');
    setNotice(`${label} · 羁绊 +${after.bondLevel - route.bondLevel}　心动 +${after.heartbeat - route.heartbeat}${pin ? ' · 获得限定徽章' : ''}`);
    onChange(next);
    setGifts(false);
  }

  function invite(place: typeof spot, won: boolean, skipped: boolean) {
    setInvitation(undefined);
    const [weather, listen, quiet, play, bright] = spots[place.id];
    const outcomes = (['listen', 'play'] as const).map(style => {
      const base = performDateAction(state, id, place.id, style);
      return base === state ? state : applyDateMinigameResult(base, id, won, skipped);
    });
    setScene({
      story: {
        id, title: place.name, bg: place.bg, weather, voiceCue: won || skipped ? 'date' : undefined,
        lines: [
          { text: place.description, expression: 'normal', speaker: 'narrator' },
          { text: place.preferred.includes(id) ? '你怎么知道我最喜欢这里？' : '难得有一个空闲的周末，今天听你的！', expression: 'happy' },
        ],
        choices: outcomes.map((next, i) => ({
          text: i ? play : listen, heartbeat: next.romance[id].heartbeat - route.heartbeat,
          bond: next.romance[id].bondLevel - route.bondLevel,
          reply: { text: i ? bright : quiet, expression: i ? 'happy' : 'blush' },
        })),
      },
      resolve: index => outcomes[index],
    });
  }

  function readChapter(number: number) {
    const chapter = CHAPTERS[id][number - 1];
    const epilogue = ending === 'true_love' ? chapter.love : chapter.partners;
    const cg = number === 3 ? dateCg(id) : number === 5 && ending === 'true_love' ? confessionCg(id) : undefined;
    setScene({
      story: {
        id, title: `第${number}幕 · ${chapter.title}`, bg: spot.bg,
        voiceCue: number === 1 ? 'greet' : number === 3 ? 'act3'
          : number === 5 && ending === 'true_love' ? 'confess' : 'encourage',
        weather: number === 3 ? 'rain' : number === 5 ? (id === 'shuyao' ? 'fireworks' : 'petals') : spots[spot.id][0],
        lines: [...chapter.lines, ...(epilogue ?? [])], choices: chapter.choices,
        cg, cgStart: number === 3 ? chapter.lines.length - 1 : chapter.lines.length,
      },
      confession: number === 5 && ending === 'true_love',
      resolve: index => applyChapterChoice(state, id, number, index),
    });
  }

  if (invitation) return <DateMinigamePanel state={state} settings={settings} id={id} place={invitation}
    onFinish={(won, skipped) => invite(invitation, won, skipped)} />;

  if (scene) return <StoryDialogModal scene={scene.story} state={state} settings={settings} onSettings={onSettings}
    onCancel={() => setScene(undefined)} onComplete={index => {
      finish(scene.resolve(index), scene.story.title);
      setScene(undefined);
    }} />;

  return <div className="modal-backdrop vn-hub" role="dialog" aria-label="周末约会与羁绊">
    <div className="modal-panel" style={{ '--accent': profile.color } as CSSProperties}>
      <div className="modal-header">
        <h2>周末约会 & 羁绊</h2>
        <span>{state.graduated ? '毕业典礼 · 第五幕只能选择一人' : `第${state.year}学年 · ${state.month} 月　周末行动 ${free}/${monthlyFreeDates}　¥${state.funds}`}</span>
        <button className="btn btn-sm btn-light" onClick={onClose}>返回</button>
      </div>
      <div className="modal-body">
        <nav>{HEROINE_IDS.map(h => <button key={h} aria-pressed={h === id} onClick={() => { setId(h); setNotice(''); }}>
          <div><Portrait id={h} emotion="normal" special={state.romance[h].outfit === 'special'}/></div>
          <span>{HEROINES[h].name}{triggerHeroineChapter(state, h) && <sup> ●</sup>}
            <small>Lv.{state.romance[h].bondLevel}　♥ {state.romance[h].heartbeat}</small></span>
        </button>)}</nav>
        <div className="vn-columns">
          <article>
            <GalgameStage id={id} emotion={special ? 'blush' : 'happy'} special={special} reduced={settings.reducedMotion}
              bg={spot.bg} weather={spots[spot.id][0]}/>
            <h3>{profile.name} <small>{profile.title}</small></h3>
            <p>{profile.bio}</p>
            <div className="vn-meter">羁绊 Lv.{route.bondLevel} {route.bondLevel < 5 && !!route.bondProgress && `+${route.bondProgress}%`} <progress value={route.heartbeat} max={100}/> ♥ {route.heartbeat}</div>
            <p>{profile.perk} +{perk.percent}%　{perk.maxed ? '✦ ' : 'Lv.5 '}{extras[id]}</p>
            <p>{special ? profile.outfit + ' · 本命守护，开场士气 +15' : '第四幕解锁 ' + profile.outfit + ' 与本命守护'}</p>
          </article>
          <section>
            <button className="btn btn-pink vn-read" disabled={!act} onClick={() => act && readChapter(act)}>
              {act ? `进入个人剧情 · 第${act}幕「${CHAPTERS[id][act - 1].title}」` :
                route.endingType ? (route.confessed ? '真爱恋人' : '青春挚友') :
                route.unlockedChapters.length < 4 ? `下一幕需要羁绊 Lv.${route.unlockedChapters.length + 1}` :
                chosenHeroine(state) ? '毕业约定已定' : '第五幕 · 毕业时达到 Lv.5'}
            </button>
            <p role="status">{notice || (act === 5 ? `即将达成 · ${ending === 'true_love' ? '真爱恋人' : '青春挚友'}` :
              '毕业时羁绊 Lv.5，心动达到 80 可告白。阅读剧情不消耗行动。')}</p>
            {!state.graduated && <>
              <div className="tab-row">
                <button className={`tab-btn ${!gifts ? 'active' : ''}`} onClick={() => setGifts(false)}>邀约 · {route.datesCount} 次</button>
                <button className={`tab-btn ${gifts ? 'active' : ''}`} onClick={() => setGifts(true)}>送礼谈心</button>
                <small>{free ? '每次行动二选一' : '下月恢复行动'}</small>
              </div>
              <div className="vn-grid">
                {gifts ? GIFTS.map(gift => <button key={gift.id} disabled={!free || state.funds < gift.cost}
                  onClick={() => finish(giveHeroineGift(state, id, gift.id), gift.name)}>
                  {gift.name} {gift.preferred === id && '♥'}
                  <small>¥{gift.cost} {route.giftedIds.includes(gift.id) && ' · 已送过'}</small>
                </button>) : LOCATIONS.map(place => {
                  const lock = dateRestriction(state, id, place.id);
                  return <button key={place.id} disabled={!free || !!lock} onClick={() => setInvitation(place)}>
                    {place.name} {place.preferred.includes(id) && '♥'}
                    <small>{lock || place.description}</small>
                  </button>;
                })}
              </div>
            </>}
            {state.graduated && <p>可先补读已解锁的前四幕，再选择一位赴约。完成第五幕后，毕业约定将写入存档。</p>}
            {route.endingType && <button className="btn btn-light" onClick={() => readChapter(5)}>重温毕业约定</button>}
          </section>
        </div>
      </div>
    </div>
  </div>;
}
