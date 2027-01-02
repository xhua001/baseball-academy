import { IS_TAPTAP, TRIAL_VERSION } from '../channel';
import { TrialLegalLinks } from './TrialPrivacy';
import React, { useState } from 'react';
import { NewGamePlusData } from '../engine/types';
import { SaveSlotId, SaveSlotMeta } from '../engine/saveManager';
import { ScenicBaseballBg, ManagerPortrait } from '../renderer/animeArt';
import { MemorialGalleryModal } from './MemorialGalleryModal';
import { HonorWallModal } from './HonorWallModal';
import { getHonorWall, totalHonors } from '../engine/honorWallStore';

interface Props {
  saveSlots: SaveSlotMeta[];
  ngPlus: NewGamePlusData;
  reducedMotion?: boolean;
  onDaily: () => void;
  onStartNew: () => void;
  onLoadSlot: (slotId: SaveSlotId) => void;
}

export const TitleScreen: React.FC<Props> = ({
  saveSlots,
  ngPlus,
  reducedMotion,
  onStartNew,
  onDaily,
  onLoadSlot,
}) => {
  const [showLoad, setShowLoad] = useState(false);
  const [showHof, setShowHof] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [showWall, setShowWall] = useState(false);

  const hasAnySave = saveSlots.some((s) => s.exists);

  return (
    <div className="app-root title-screen">
      <ScenicBaseballBg variant="spring" />
      <main className="title-sheet">
        <header>
          <p className="title-meta">{IS_TAPTAP ? `免费试玩 · 无广告 · 无内购 · v${TRIAL_VERSION}` : '高中三年青春物语 · v5.1.1'}</p>
          <h1><span>青春全垒打</span><small>棒球学院物语</small></h1>
        </header>
        <p className="title-description">建起你的棒球部，带队打进夏季全国大赛。</p>
        <div className="title-cast" aria-label="社团经理人">
          {([['xiaoxia', '林小夏'], ['zhiqiu', '苏知秋'], ['yuzhi', '白书瑶']] as const).map(([id, name]) => (
            <figure key={id}><ManagerPortrait managerId={id} level={1} size={64} /><figcaption>{name}</figcaption></figure>
          ))}
        </div>
        <div className="title-actions">
          <button className="btn title-new" onClick={onStartNew}>开启新的高中三年 <span aria-hidden="true">→</span></button>
          <button className="btn btn-gold" onClick={onDaily}>📅 每日残局</button>
          {hasAnySave && <button className="btn btn-light" onClick={() => setShowLoad(true)}>继续游玩（读档）</button>}
          <button className="btn btn-light" onClick={() => setShowHof(true)}>名人堂（{ngPlus.hallOfFame.length}）</button>
          <button className="btn btn-light" onClick={() => setShowGallery(true)}>📸 青春相册</button>
          <button className="btn btn-light" onClick={() => setShowWall(true)}>🏛️ 学院荣誉墙（{totalHonors(getHonorWall())}）</button>
        </div>
        <details className="title-notes">
          <summary>{IS_TAPTAP ? '新手指南与赛事' : '学期与赛事'}</summary>
          {IS_TAPTAP && <p>你是棒球部监督。入学后先到「球队/特训」安排训练，再用「建造」补充设施。从「日程」查看对手，到「比赛」指挥球队。离开前点左上角「存档」。</p>}
          <p>横屏箱庭校园建设 × 棒球王牌养成 × 经理人好感羁绊。征战 4 月校运会、春季大赛、夏季全国大赛和 10 月国庆赛会。</p>
          <p>{IS_TAPTAP ? '进度保存在当前游戏环境，切换安装版本不会自动同步。' : '买断制纯享完整版 · 零广告零内购。'}</p>
        </details>
        {IS_TAPTAP && <TrialLegalLinks />}
        {ngPlus.playthroughCount > 0 && (
          <p className="title-inherit">二周目继承已生效 · {ngPlus.discoveredComboIds.length} 个相性图鉴 · {ngPlus.heirloomEquipmentIds.length} 件毕业纪念饰品</p>
        )}
      </main>

      {/* Load Save Modal */}
      {showLoad && (
        <div className="modal-backdrop" onClick={() => setShowLoad(false)}>
          <div className="modal-panel" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>📂 选择存档继续青春物语</h2>
              <button className="btn btn-sm btn-light" onClick={() => setShowLoad(false)}>
                关闭
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {saveSlots.map((slot) => (
                <div
                  key={slot.slotId}
                  className="item-card"
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 800 }}>
                      {slot.slotId === 'auto' ? '🔄 自动存档' : `💾 存档槽 ${slot.slotId.replace('slot', '')}`}
                      {slot.isEasterEggSSR && (
                        <span className="badge badge-ssr" style={{ marginLeft: 6 }}>
                          SSR 华堂堂
                        </span>
                      )}
                    </div>
                    {slot.exists ? (
                      <div style={{ fontSize: 12, color: '#475569' }}>
                        {slot.schoolName} · 第{slot.year}学年 {slot.month}月 · 主角：{slot.protagonistName}
                      </div>
                    ) : (
                      <div style={{ fontSize: 12, color: '#94a3b8' }}>空存档</div>
                    )}
                  </div>
                  <button
                    className="btn btn-sm btn-primary"
                    disabled={!slot.exists}
                    onClick={() => onLoadSlot(slot.slotId)}
                  >
                    读取
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Hall of Fame Modal */}
      {showHof && (
        <div className="modal-backdrop" onClick={() => setShowHof(false)}>
          <div className="modal-panel" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>🏆 学院历史名人堂</h2>
              <button className="btn btn-sm btn-light" onClick={() => setShowHof(false)}>
                关闭
              </button>
            </div>
            <div className="modal-body">
              {ngPlus.hallOfFame.length === 0 ? (
                <p style={{ color: '#64748b', textAlign: 'center', padding: 20 }}>
                  完成一次完整的高中三年毕业典礼后，你的传奇战绩将被永久铭刻在这里！
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {ngPlus.hallOfFame.map((e) => (
                    <div key={e.id} className={`item-card ${e.isEasterEggSSR ? 'ssr' : ''}`}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                        <span>
                          [{e.finalRank}级] {e.schoolName} · 主角 {e.protagonistName}
                        </span>
                        <span style={{ color: '#d97706' }}>总分 {e.score}</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#475569' }}>
                        冠军数：{e.championships} · 毕业羁绊：{e.endingManagerName || '热血青春结局'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {showGallery && <MemorialGalleryModal reduced={reducedMotion} onClose={() => setShowGallery(false)} />}
      {showWall && <HonorWallModal inherited={ngPlus.heirloomEquipmentIds} onClose={() => setShowWall(false)} />}
    </div>
  );
};
