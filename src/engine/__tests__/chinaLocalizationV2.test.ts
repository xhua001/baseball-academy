import { describe, expect, it } from 'vitest';
import { createNewGameState } from '../seasonEngine';
import {
  DEFAULT_PROTAGONIST_NAME,
  DEFAULT_SCHOOL_NAME,
  EASTER_EGG_BONUS_FUNDS,
  EASTER_EGG_EQUIPMENT_SET,
  EASTER_EGG_NAME,
} from '../protagonist';
import { RIVAL_SCHOOLS } from '../../data/rivals';
import { RIVAL_CHARACTERS } from '../../data/storyline';
import { MANAGERS } from '../../data/managers';

const baseAppearance = {
  hairStyle: 0,
  hairColor: '#1e293b',
  eyeStyle: 0,
  accessory: 0,
  uniformId: 'classic_stripe',
};

describe('v2.0 China Mainland Localization & Easter Egg Upgrade', () => {
  it('defaults to 上海申江中学 and 陆明轩', () => {
    const state = createNewGameState('', {
      name: '',
      gender: 'male',
      appearance: baseAppearance,
      position: 'P',
    });
    expect(state.schoolName).toBe('上海申江中学');
    expect(DEFAULT_SCHOOL_NAME).toBe('上海申江中学');
    expect(state.roster[0].name).toBe('陆明轩');
    expect(DEFAULT_PROTAGONIST_NAME).toBe('陆明轩');
    expect(state.roster[0].isEasterEggSSR).toBe(false);
  });

  it('grants 华堂堂 Easter Egg +5000 funds and full 4-slot equipment set', () => {
    const normalState = createNewGameState(DEFAULT_SCHOOL_NAME, {
      name: DEFAULT_PROTAGONIST_NAME,
      gender: 'male',
      appearance: baseAppearance,
      position: 'P',
    });
    const eggState = createNewGameState(DEFAULT_SCHOOL_NAME, {
      name: EASTER_EGG_NAME,
      gender: 'male',
      appearance: baseAppearance,
      position: 'P',
    });

    expect(eggState.roster[0].isEasterEggSSR).toBe(true);
    expect(eggState.roster[0].name).toBe('华堂堂');
    expect(eggState.funds - normalState.funds).toBe(EASTER_EGG_BONUS_FUNDS);
    expect(EASTER_EGG_BONUS_FUNDS).toBe(5000);

    for (const eqId of EASTER_EGG_EQUIPMENT_SET) {
      expect(eggState.inventoryEquipment).toContain(eqId);
      expect(eggState.roster[0].equipmentIds).toContain(eqId);
      expect(eggState.equipmentStars?.[eqId]).toBe(1);
    }
    expect(eggState.roster[0].equipmentIds.length).toBe(4);
  });

  it('has 64 unique Chinese regional schools and localized rivals & managers', () => {
    expect(RIVAL_SCHOOLS.length).toBe(64);
    const uniqueNames = new Set(RIVAL_SCHOOLS.map((s) => s.name));
    expect(uniqueNames.size).toBe(64);

    const rivalNames = RIVAL_CHARACTERS.map((r) => r.name);
    expect(rivalNames).toEqual(['沈凌云', '顾清寒', '秦烈阳', '谢知行']);

    const managerNames = MANAGERS.map((m) => m.name);
    expect(managerNames).toEqual(['林小夏', '苏知秋', '白书瑶']);

    const forbidden = ['天城', '白鸟', '黑泽', '御影', '白羽织', '帝王大阪', '苍龙东都', '白凰', '西京'];
    const allText = [
      ...RIVAL_SCHOOLS.map((s) => `${s.name}|${s.aceName}|${s.region}`),
      ...RIVAL_CHARACTERS.map((r) => `${r.name}|${r.schoolName}`),
      ...MANAGERS.map((m) => m.name),
    ].join('\n');
    for (const word of forbidden) {
      expect(allText).not.toContain(word);
    }
  });
});
