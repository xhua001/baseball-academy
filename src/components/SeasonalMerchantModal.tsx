import { useState } from 'react';
import type { GameState } from '../engine/types';
import { EQUIPMENT_MAP } from '../data/traits';
import { purchaseMerchantOffer, upgradableTraits } from '../engine/seasonalMerchantEngine';

interface Props { state: GameState; onChange: () => void; onClose: () => void }
export function SeasonalMerchantModal({ state, onChange, onClose }: Props) {
  const [target, setTarget] = useState('recover');
  const [message, setMessage] = useState('每款限购一次，月底离开。');
  const visit = state.seasonalMerchant;
  if (!visit?.active) return null;
  const restricted = state.challengeModifiers?.includes('mod_no_ssr_shop');
  return <div className="modal-backdrop" onClick={onClose}>
    <section className="modal-panel merchant-panel" role="dialog" aria-modal="true" aria-label="神秘游商"
      onClick={e => e.stopPropagation()}>
      <header className="modal-header"><strong>🏮 神秘游商 · {state.month} 月限定</strong>
        <b>经费 ¥{state.funds}</b><button className="btn btn-sm btn-light" onClick={onClose}>离开</button></header>
      <div className="modal-body">
        <div role="status">{message}</div>
        <div className="merchant-grid">{visit.offers.map(offer => {
          const item = EQUIPMENT_MAP.get(offer.equipmentId ?? '');
          const [title, text] = {
            forge_pack: ['🪨 锻造石礼包', '七折特惠 · 锻造石 ×3'],
            featured_gear: ['🎁 ' + item?.rarity + ' · ' + item?.name, '七折抢先购 · ' + item?.description],
            mystery_box: ['🔮 老匠人盲盒装备袋', restricted ? '必得 R 以上 · 31% SR' : '必得 R 以上 · 25% SR · 6% SSR'],
            master_scroll: ['📜 宗师秘传书', '选择效果，购买后立即生效'],
          }[offer.id];
          const short = state.funds < offer.price;
          return <article key={offer.id}>
            <b>{title}</b><small>{text}</small>
            {offer.id === 'master_scroll' && <select aria-label="秘传书用途" value={target}
              disabled={offer.purchased} onChange={e => setTarget(e.target.value)}>
              <option value="recover">全队疲劳 −40</option>
              {state.roster.filter(p => upgradableTraits(p).length).map(p =>
                <option key={p.id} value={p.id}>{p.name} · 随机特技 +1 星</option>)}
            </select>}
            <button className="btn btn-sm btn-gold" disabled={offer.purchased || short} onClick={() => {
              const result = purchaseMerchantOffer(state, offer.id, target);
              setMessage(result.message);
              if (result.ok) onChange();
            }}>{offer.purchased ? '本月售罄' : (short ? '经费不足' : '购入') + ' ¥' + offer.price}</button>
          </article>;
        })}</div>
      </div>
    </section>
  </div>;
}
