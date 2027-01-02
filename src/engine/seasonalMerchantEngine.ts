import { EQUIPMENT_MAP, EQUIPMENTS } from '../data/traits';
import { grantEquipment } from './equipmentEngine';
import { getTraitStars, learnOrUpgradeTraitStar } from './depthProgressionEngine';
import { fnv1a, mulberry32 } from './seededRandom';
import type { GameState, MerchantOffer, Player, Rarity, SeasonalMerchantState } from './types';

const visitMonths = [3, 6, 9, 12];
const merchantMonthKey = (s: GameState) => s.year + '-' + s.month + '-' + s.totalMonthsElapsed;
const randomFor = (s: GameState, purpose: string) =>
  mulberry32(fnv1a(s.honorRunId + ':' + merchantMonthKey(s) + ':' + purpose));

function gear(state: GameState, rarity: Rarity, random: () => number) {
  if (rarity === 'SSR' && state.challengeModifiers?.includes('mod_no_ssr_shop')) rarity = 'SR';
  const pool = EQUIPMENTS.filter(eq => eq.cost > 0 && eq.rarity === rarity);
  return pool[Math.floor(random() * pool.length)];
}

export function rollMysteryGear(state: GameState, random = randomFor(state, 'box')) {
  const roll = random();
  return gear(state, roll < .06 ? 'SSR' : roll < .31 ? 'SR' : 'R', random);
}

function buildVisit(state: GameState): SeasonalMerchantState {
  const random = randomFor(state, 'merchant');
  const monthKey = merchantMonthKey(state);
  if (random() >= .80) return { monthKey, active: false, offers: [] };
  const featured = gear(state, random() < .25 ? 'SSR' : 'SR', random);
  return { monthKey, active: true, offers: [
    { id: 'forge_pack', price: 420, purchased: false },
    { id: 'featured_gear', price: Math.round(featured.cost * .7), equipmentId: featured.id, purchased: false },
    { id: 'mystery_box', price: 680, purchased: false },
    { id: 'master_scroll', price: 550, purchased: false },
  ] };
}

export function refreshSeasonalMerchant(state: GameState) {
  if (!visitMonths.includes(state.month) || state.graduated || !state.totalMonthsElapsed) {
    state.seasonalMerchant = null;
  } else if (state.seasonalMerchant?.monthKey !== merchantMonthKey(state)) {
    state.seasonalMerchant = buildVisit(state);
  }
  return state.seasonalMerchant;
}

export function hydrateMerchant(state: GameState) {
  const saved = state.seasonalMerchant;
  state.seasonalMerchant = null;
  if (!saved || saved.monthKey !== merchantMonthKey(state) || !Array.isArray(saved.offers)) return;
  const visit = refreshSeasonalMerchant(state);
  if (!visit) return;
  // Trust only sold flags. Rebuild prices, gear and visit eligibility from the career seed.
  for (const offer of visit.offers) {
    offer.purchased = saved.offers.some(o => o?.id === offer.id && o.purchased === true);
  }
}

export function upgradableTraits(player: Player) {
  return player.traits.filter(id => getTraitStars(player, id) < 5);
}

export function purchaseMerchantOffer(state: GameState, id: MerchantOffer['id'], target: string = 'recover') {
  const visit = state.seasonalMerchant;
  const offer = visit?.offers.find(o => o.id === id);
  if (!visit?.active || visit.monthKey !== merchantMonthKey(state) || !visitMonths.includes(state.month) || !offer || state.graduated)
    return { ok: false, message: '游商已离开校园' };
  if (offer.purchased) return { ok: false, message: '本月已售罄' };
  if (state.funds < offer.price) return { ok: false, message: '经费不足' };
  let message: string;
  if (id === 'forge_pack') {
    state.forgeMaterials = (state.forgeMaterials ?? 0) + 3;
    message = '锻造石 +3';
  } else if (id === 'master_scroll') {
    if (target === 'recover') {
      for (const p of state.roster) p.fatigue = Math.max(0, p.fatigue - 40);
      message = '全队疲劳 −40';
    } else {
      const p = state.roster.find(p => p.id === target);
      const traits = p && upgradableTraits(p);
      if (!p || !traits?.length) return { ok: false, message: '该球员没有可升星的特技' };
      const trait = traits[Math.floor(randomFor(state, 'scroll:' + p.id)() * traits.length)];
      message = p.name + ' · ' + learnOrUpgradeTraitStar(p, trait, state).summary;
    }
  } else {
    const item = id === 'featured_gear' ? EQUIPMENT_MAP.get(offer.equipmentId ?? '') : rollMysteryGear(state);
    if (!item?.cost || (item.rarity === 'SSR' && state.challengeModifiers?.includes('mod_no_ssr_shop')))
      return { ok: false, message: '该装备不可购入' };
    grantEquipment(state, item.id);
    message = item.rarity + ' · ' + item.name + ' 已入库';
  }
  state.funds -= offer.price;
  offer.purchased = true;
  state.newsTicker.unshift('🏮 神秘游商 · ' + message);
  state.newsTicker.splice(12);
  return { ok: true, message };
}
