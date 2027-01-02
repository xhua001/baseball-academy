import { getActiveEquipmentSets, EQUIPMENT_SETS, itemSets } from '../data/equipmentSets';
import { getShopCost } from '../engine/coachTalentEngine';
import { useState } from 'react';
import { EQUIPMENT_MAP, EQUIPMENTS } from '../data/traits';
import type { EquipmentDef, GameState, Player, PlayerStats } from '../engine/types';
import {
  autoEquip, availableCount, buyEquipment, equipItem, equipmentLock, equipmentUpgradeCost,
  forgeUpgradeEquipment, getEquipmentMaxStarPerk, getEquipmentStars,
  getPlayerAptitudeForPosition, previewLoadout,
} from '../engine/depthProgressionEngine';
import { getEffectiveStats, getPlayerOverall } from '../engine/protagonist';
import { PlayerAvatar } from '../renderer/animeArt';
import './equipment.css';

const statLabels: Record<keyof PlayerStats, string> = {
  power: '力量', contact: '巧打', speed: '跑垒', arm: '肩力', defense: '守备',
  stamina: '体力', study: '学力', breaking: '变化', control: '控球', velocity: '球速',
};
const slots: EquipmentDef['slot'][] = ['bat', 'glove', 'cleats', 'charm', 'charm', 'charm', 'charm', 'charm'];
const slotNames = { bat: '🏏 球棒', glove: '🧤 手套', cleats: '👟 钉鞋', charm: '🎗️ 饰品' };

interface Props {
  state: GameState;
  player: Player;
  onUpdate?: () => void;
  onNotify?: (message: string) => void;
}

export function EquipmentPanel({ state, player, onUpdate, onNotify }: Props) {
  const [selected, setSelected] = useState(0);
  const { active } = getActiveEquipmentSets(player);
  const current = getEffectiveStats(player, state.equipmentStars, state);
  const position = player.assignedPosition ?? player.position;
  const slot = slots[selected];
  const worn = slots.map((key, i) => {
    const id = player.equipmentIds.filter(id => EQUIPMENT_MAP.get(id)?.slot === key)[Math.max(0, i - 3)];
    return EQUIPMENT_MAP.get(id);
  });
  const replace = worn[selected]?.id;
  const notify = (result: { ok: boolean; summary?: string; error?: string }) => {
    if (result.ok) onUpdate?.();
    onNotify?.(result.summary ?? result.error ?? '');
  };
  const unload = (id?: string) => {
    player.equipmentIds = id ? player.equipmentIds.filter(item => item !== id) : [];
    notify({ ok: true, summary: '已卸下装备并归还仓库' });
  };

  const renderSlot = (key: EquipmentDef['slot'], index: number) => {
    const eq = worn[index];
    return <button key={index} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>
      {slotNames[key]}{index >= 3 && ' ' + (index - 2)}
      <b>{eq ? '★' + getEquipmentStars(state, eq.id) + ' ' + eq.name : '空位'}</b>
    </button>;
  };

  return <div className="gear-desk">
    <aside>
      <div className="gear-profile">
        <PlayerAvatar appearance={player.appearance} position={position} portraitId={player.portraitId}
          edition={player.portraitEdition} name="" isSSR={player.isEasterEggSSR} size={56} />
        <strong>{player.name} · {position}({getPlayerAptitudeForPosition(player, position)})<br/>
          综合 {getPlayerOverall(player, state.equipmentStars, state)} · 已穿 {player.equipmentIds.length}/8</strong>
      </div>
      {active.map(({ id, count }) => <div className="resonance" key={id}>
        <b>{EQUIPMENT_SETS[id].name} · 套装 {count >= 4 ? 4 : 2}/4 已激活</b>
        <small>{EQUIPMENT_SETS[id].two}{count >= 4 && ' · ' + EQUIPMENT_SETS[id].four}</small>
      </div>)}
      <div className="gear-slots">{slots.slice(0, 3).map(renderSlot)}</div>
      <div className="gear-slots">{slots.slice(3).map((s, i) => renderSlot(s, i + 3))}</div>
      <div className="gear-actions">
        <button className="btn btn-green btn-sm" onClick={() => notify(autoEquip(state, player))}>一键最优配装</button>
        <button className="btn btn-light btn-sm" disabled={!player.equipmentIds.length} onClick={() => unload()}>一键全卸下</button>
      </div>
      <small>自动配装仅用本人装备与仓库闲置品。点击槽位可指定替换。</small>
    </aside>
    <section>
      <header><strong>{slotNames[slot]}{slot === 'charm' && ' ' + (selected - 2)} · 仓库与商店</strong>
        <span>¥{state.funds} · 🪨{state.forgeMaterials ?? 0}</span></header>
      <small>购入增加件数，锻造只提升同款星级。下方显示{replace ? '替换「' + worn[selected]?.name + '」' : '装备'}后的实际变化。</small>
      {EQUIPMENTS.filter(eq => eq.slot === slot).map(eq => {
        const owners = state.roster.filter(p => p.equipmentIds.includes(eq.id));
        const equipped = owners.includes(player);
        const total = state.equipmentStock[eq.id] ?? 0;
        const idle = availableCount(state, eq.id);
        const stars = getEquipmentStars(state, eq.id) || 1;
        const cost = equipmentUpgradeCost(state, stars);
        const locked = equipmentLock(state, eq);
        const price = getShopCost(state, eq.cost);
        const next = equipped ? player.equipmentIds.filter(id => id !== eq.id) : previewLoadout(player, eq, replace);
        const preview = getEffectiveStats({ ...player, equipmentIds: next ?? player.equipmentIds }, state.equipmentStars, state);
        const changes = (Object.keys(statLabels) as (keyof PlayerStats)[]).filter(k => current[k] !== preview[k]);
        const use = (source?: 'borrow' | 'buy', from?: string) => {
          const result = equipItem(state, player.id, eq.id, { replace, source, from });
          if (result.ok && slot === 'charm' && !replace) {
            const count = player.equipmentIds.filter(id => EQUIPMENT_MAP.get(id)?.slot === 'charm').length;
            setSelected(Math.min(7, 3 + count));
          }
          notify(result);
        };
        return <article className={'gear-card gear-' + eq.rarity} key={eq.id}>
          <header><strong>{locked && !total ? '🔒 ' : ''}{eq.rarity} · {eq.name} ★{stars}</strong>
            <b>{eq.cost ? '¥' + price : '唯一传家宝'}</b></header>
          {itemSets.get(eq.id)?.map(id => <details key={id} className="set-tag" data-lit={active.some(a => a.id === id)}>
            <summary>{EQUIPMENT_SETS[id].name} · 套装效果</summary>
            2 件 · {EQUIPMENT_SETS[id].two}　4 件 · {EQUIPMENT_SETS[id].four}
          </details>)}
          <div>{eq.legendarySkill && <strong>🌟 {eq.legendarySkill} · </strong>}{eq.description}</div>
          {stars === 5 && <strong>✨ {getEquipmentMaxStarPerk(eq.id).label}</strong>}
          {locked && !!eq.cost && <div>🔒 购入条件 · {locked}</div>}
          <div>仓库闲置 {idle} / 总计 {total}{total > 0 && !idle && ' · 已全部穿戴'}
            {owners.length > 0 && '（' + owners.map(p => p.name).join('、') + '穿戴中）'}</div>
          <div className="gear-changes">{equipped && '卸下 '}
            {changes.length === 0 && '属性不变'}
            {changes.map(k => <b key={k} style={{ color: preview[k] > current[k] ? '#047857' : '#b91c1c' }}>
              {preview[k] > current[k] ? '+' : ''}{Math.round((preview[k] - current[k]) * 100) / 100} {statLabels[k]}</b>)}
          </div>
          <div className="gear-actions">
            {equipped && <button className="btn btn-light btn-sm" onClick={() => unload(eq.id)}>卸下</button>}
            {!equipped && idle > 0 && <button className="btn btn-green btn-sm" onClick={() => use()}>从仓库装备</button>}
            {!locked && <button className="btn btn-primary btn-sm" disabled={state.funds < price}
              onClick={() => equipped || idle ? notify(buyEquipment(state, eq.id)) : use('buy')}>
              {equipped || idle ? '再买 1 件入库' : total ? '再买 1 件给 TA' : '购买并装备'} ¥{price}
            </button>}
            {!equipped && !idle && owners.map(p => <button key={p.id} className="btn btn-light btn-sm"
              onClick={() => use('borrow', p.id)}>从队友借调 · {p.name}</button>)}
            {total > 0 && stars < 5 && <button className="btn btn-gold btn-sm"
              disabled={state.funds < cost || (state.forgeMaterials ?? 0) < stars}
              onClick={() => notify(forgeUpgradeEquipment(state, eq.id))}>
              锻造至 ★{stars + 1} · 🪨{stars} + ¥{cost}</button>}
          </div>
        </article>;
      })}
    </section>
  </div>;
}
