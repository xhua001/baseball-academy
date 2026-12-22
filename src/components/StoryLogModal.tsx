import { RivalBadge } from './RivalBadge';
import React, { useState } from 'react';
import { GameState, StoryNodeDef } from '../engine/types';
import {
  RIVAL_CHARACTERS,
  STORY_ACT_NAMES,
  STORY_NODES,
} from '../data/storyline';
import { getStoryProgressSummary } from '../engine/storyEngine';

interface StoryLogModalProps {
  state: GameState;
  onReplayNode: (node: StoryNodeDef) => void;
  onClose: () => void;
}

export const StoryLogModal: React.FC<StoryLogModalProps> = ({
  state,
  onReplayNode,
  onClose,
}) => {
  const [tab, setTab] = useState<'main' | 'rivals'>('main');
  const summary = getStoryProgressSummary(state);
  const completedSet = new Set(state.storyState?.completedNodeIds ?? []);
  const unlockedRivals = new Set(state.storyState?.unlockedRivalIds ?? []);
  const rivalRecords = state.storyState?.rivalRecords ?? {};
  const badges = state.storyState?.earnedBadges ?? [];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-panel story-log-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ minWidth: 0 }}>
            <h2>📖 青春手账 · 主线与一生之敌</h2>
            <div className="story-log-sub">
              {summary.currentActTitle} · 进度 {summary.completedCount}/{summary.totalCount}
              {summary.nextNode
                ? ` · 下个节点：高${summary.nextNode.triggerYear} ${summary.nextNode.triggerMonth}月「${summary.nextNode.title}」`
                : ' · 全部主线篇章已达成！'}
            </div>
          </div>
          <button type="button" className="btn btn-sm btn-light" onClick={onClose}>
            ✕ 关闭
          </button>
        </div>

        <div className="story-log-tabs">
          <button
            type="button"
            className={`btn btn-sm ${tab === 'main' ? 'btn-primary' : 'btn-light'}`}
            onClick={() => setTab('main')}
          >
            📜 主线进度 ({summary.completedCount}/{summary.totalCount})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'rivals' ? 'btn-primary' : 'btn-light'}`}
            onClick={() => setTab('rivals')}
          >
            🔥 一生之敌档案 ({unlockedRivals.size}/{RIVAL_CHARACTERS.length})
          </button>
          {badges.length > 0 && (
            <div className="story-badge-strip">
              {badges.map((b) => (
                <span key={b} className="story-earned-badge">
                  🏅 {b}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="modal-body story-log-body">
          {tab === 'main' ? (
            <div className="story-acts-list">
              {([1, 2, 3] as const).map((act) => {
                const actNodes = STORY_NODES.filter((n) => n.act === act);
                return (
                  <div key={act} className="story-act-section">
                    <h4 className="story-act-heading">{STORY_ACT_NAMES[act]}</h4>
                    <div className="story-node-grid">
                      {actNodes.map((node) => {
                        const done = completedSet.has(node.id);
                        const outcome = state.storyState?.nodeOutcomes?.[node.id];
                        return (
                          <div
                            key={node.id}
                            className={`story-node-card ${done ? 'is-done' : 'is-locked'}`}
                          >
                            <div className="story-node-head">
                              <span className="story-node-num">
                                M{String(node.order).padStart(2, '0')}
                              </span>
                              <span className="story-node-time">
                                高{node.triggerYear} · {node.triggerMonth}月
                              </span>
                              <span className={`story-node-status ${done ? 'done' : ''}`}>
                                {done
                                  ? outcome === 'win'
                                    ? '🏆 破壁达成'
                                    : outcome === 'loss'
                                      ? '🔥 卧薪尝胆'
                                      : outcome === 'archived'
                                        ? '📁 历史归档'
                                        : '✅ 已达成'
                                  : '🔒 未到达'}
                              </span>
                            </div>
                            <div className="story-node-title">{node.title}</div>
                            <div className="story-node-reward">{node.rewardSummary}</div>
                            {done && (
                              <button
                                type="button"
                                className="btn btn-sm btn-light story-replay-btn"
                                onClick={() => onReplayNode(node)}
                              >
                                🎬 重温剧情
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rival-dossier-grid">
              {RIVAL_CHARACTERS.map((rival) => {
                const unlocked = unlockedRivals.has(rival.id);
                const rec = rivalRecords[rival.id] ?? { wins: 0, losses: 0 };
                const imgSrc = rival.portraitUrl.startsWith('./')
                  ? `${import.meta.env.BASE_URL}${rival.portraitUrl.slice(2)}`
                  : rival.portraitUrl;
                return (
                  <div
                    key={rival.id}
                    className={`rival-dossier-card ${unlocked ? 'is-unlocked' : 'is-locked'}`}
                    style={{ borderTopColor: rival.accentColor }}
                  >
                    <div className="rival-dossier-top">
                      <div className="rival-dossier-avatar">
                        <img
                          src={imgSrc}
                          alt={unlocked ? rival.name : '未知宿敌'}
                          className={unlocked ? '' : 'is-silhouette'}
                          draggable={false}
                        />
                      </div>
                      <div className="rival-dossier-info">
                        <div className="rival-dossier-name-row">
                          <span
                            className="rival-code-tag"
                            style={{ backgroundColor: rival.accentColor }}
                          >
                            {rival.code}
                          </span>
                          <strong>{unlocked ? rival.name : '？？？'}</strong>{unlocked && <RivalBadge />}
                          <span className="rival-epithet-tag">{rival.epithet}</span>
                        </div>
                        <div className="rival-dossier-school">
                          {rival.schoolName} · {rival.positionLabel}
                        </div>
                        <div className="rival-dossier-record">
                          交手战绩：<strong>{rec.wins} 胜 {rec.losses} 负</strong>
                        </div>
                      </div>
                    </div>
                    <p className="rival-dossier-summary">
                      {unlocked
                        ? rival.summary
                        : '随着主线推进或在正式大赛/练习赛遭遇其所属豪门后解锁完整档案。'}
                    </p>
                    {unlocked && (
                      <div
                        className="rival-dossier-quote"
                        style={{ borderLeftColor: rival.accentColor }}
                      >
                        「{rival.signatureQuote}」
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
