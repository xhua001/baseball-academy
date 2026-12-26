import { describe, it, expect } from 'vitest';
import { RIVAL_CHARACTERS } from '../src/data/storyline';
import { RIVAL_MAP, RIVAL_SCHOOLS, generateRecruitCandidatesFromRival, isLifelongRivalName } from '../src/data/rivals';
import { FACILITIES } from '../src/data/facilities';
import { createNewGameState, recruitPlayerFromRival } from '../src/engine/seasonEngine';
import { autoPlaceFacilityOnCampus, findOptimalFacilityPlacement, canPlaceFacility,
  relocateFacility, placeFacilityOnCampus } from '../src/engine/campusEngine';

const game = () => createNewGameState('', {
  name: '', gender: 'male', position: 'P',
  appearance: { hairStyle: 0, hairColor: '#1e293b', eyeStyle: 0, accessory: 0, uniformId: 'classic_stripe' },
});

describe('4.1 校园商店', () => {
  it('所有设施可以合法落位，预览不改档，预览结果与实际激活一致', () => {
    for (const f of FACILITIES) {
      const s = game();
      s.funds = 100000;
      s.reputation = 200;
      const before = structuredClone(s);
      const spot = findOptimalFacilityPlacement(s, f.id)!;
      expect(s).toEqual(before);
      expect(canPlaceFacility(s.facilities, s.gridWidth, s.gridHeight, f.id, spot.gx, spot.gy)).toBe(true);
      expect(autoPlaceFacilityOnCampus(s, f.id).ok).toBe(true);
      expect(s.funds).toBe(before.funds - f.cost);
      expect(s.facilities.at(-1)).toMatchObject({ defId: f.id, gx: spot.gx, gy: spot.gy });
      expect(s.activeCombos.filter(c => !before.activeCombos.some(b => b.comboId === c.comboId))
        .map(c => c.comboId)).toEqual(spot.comboIds);
    }
  });
  it('商业区外的荣誉廊优先，搬迁免费，限建一座且可迁回', () => {
    const s = game();
    const result = autoPlaceFacilityOnCampus(s, 'honor_wall');
    expect(result.newlyDiscoveredCombos).toContain('honor_corridor');
    const {gx, gy, uid} = s.facilities.at(-1)!;
    const money = s.funds;
    expect(relocateFacility(s, uid, 0, 0).ok).toBe(true);
    expect(s.funds).toBe(money);
    expect(placeFacilityOnCampus(s, 'honor_wall', gx, gy).ok).toBe(false);
    expect(relocateFacility(s, uid, gx, gy)).toMatchObject({ ok: true, newlyDiscoveredCombos: [] });
    expect(s.funds).toBe(money);
    expect(s.activeCombos.some(c => c.comboId === 'honor_corridor')).toBe(true);
  });
  it('满图、资金不足与未解锁均不扣款', () => {
    const s = game();
    expect(autoPlaceFacilityOnCampus(s, 'pro_stadium').ok).toBe(false);
    s.funds = 449;
    expect(autoPlaceFacilityOnCampus(s, 'honor_wall').ok).toBe(false);
    s.gridWidth = s.gridHeight = 1;
    expect(autoPlaceFacilityOnCampus(s, 'pro_stadium').placement).toBeNull();
    expect(placeFacilityOnCampus(s, 'sakura_tree', 0, 0).ok).toBe(true);
    const before = structuredClone(s);
    expect(autoPlaceFacilityOnCampus(s, 'honor_wall').error).toContain('空地不足');
    expect(s).toEqual(before);
  });
});

describe('4.1 宿敌', () => {
  it('64 校均有三位可选人，四校另有只读铭牌', () => {
    for (const r of RIVAL_SCHOOLS) {
      const { candidates, lockedRivalAce } = generateRecruitCandidatesFromRival(r, 'classic_stripe', 5);
      expect(new Set(candidates.map(c => c.name)).size).toBe(3);
      expect(candidates.some(c => isLifelongRivalName(c.name))).toBe(false);
      expect(lockedRivalAce?.name).toBe(RIVAL_CHARACTERS.find(c => c.schoolId === r.id)?.name);
    }
  });
  it.each(RIVAL_CHARACTERS)('拒绝 $name 本人与元数据伪造，允许二号王牌', r => {
    const s = game();
    const { candidates: [p] } = generateRecruitCandidatesFromRival(RIVAL_MAP[r.schoolId], 'classic_stripe');
    const before = structuredClone(s);
    for (const partial of [{ name: r.name }, { isLifelongRival: true }, { recruitable: false }]) {
      expect(recruitPlayerFromRival(s, { ...p, ...partial }).ok).toBe(false);
      expect(s).toEqual(before);
    }
    expect(recruitPlayerFromRival(s, p).ok).toBe(true);
  });
});
