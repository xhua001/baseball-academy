// The offline viewer and the standalone HTML page both consume this copy.
// Bump the revision when the scope, contact information or terms change.
export const TRIAL_POLICY_VERSION = '5.2.0-review.1';
export const TRIAL_CONSENT_KEY = 'baseball_academy_taptap_consent';
const operator = '待填写个人开发者主体';
const contact = '待填写可接收隐私请求的联系方式';
const effectiveDate = '待填写生效日期';
export const TRIAL_POLICY_DRAFT = TRIAL_POLICY_VERSION.includes('review') ||
  [operator, contact, effectiveDate].some(value => !value.trim() || value.includes('待填写'));

export const TRIAL_NAME = '青春全垒打：棒球学院物语';
export const TRIAL_NOTICE = TRIAL_POLICY_DRAFT ? '本地预审稿 · 尚未生效' : 'TapTap 免费试玩版';
export const TRIAL_METADATA = [
  '开发者　' + operator,
  '联系方式　' + contact,
  '生效日期　' + effectiveDate,
  '文档版本　' + TRIAL_POLICY_VERSION,
];

export const TRIAL_DOCUMENTS = {
  privacy: {
    title: '隐私政策',
    sections: [
      ['适用范围', '本政策介绍《青春全垒打：棒球学院物语》TapTap 免费试玩版如何处理信息。游戏本身提供单机玩法，无需另建游戏账号，也不要求填写真实姓名。'],
      ['本地记录', '进入游戏前，游戏只核对本地的协议同意版本。点击同意后会在当前运行环境保存该版本，避免重复询问。不同意可退出，不会删除已有存档。'],
      ['进度与设置', '游戏在本地保存你填写的校名和角色名、球队阵容、比赛进度、荣誉、成就及音画设置，用来读档、恢复偏好和继承游戏进度。建议使用虚构名称，不写个人联系方式。导入本局时，游戏会在本地保留最近一次导入前的进度与自动档，供你撤销。游戏本身不将这些记录上传至开发者服务器。'],
      ['文件与分享', '仅在你主动操作并且运行环境支持时，游戏才读取你选择的备份文件，或导出存档、纪念图片和挑战码。复制挑战码会写入剪贴板。分享前请检查其中的名称和阵容。导出到游戏外的副本由你保管和删除。'],
      ['平台与设备服务', '游戏使用包内音频，部分剧情可调用设备的本地中文朗读功能，可在设置中关闭语音。游戏未接入广告和付费服务。TapTap 客户端及 TapPlay 提供的启动、实名认证、防沉迷等服务，由平台依据其隐私政策处理。请在客户端查看相应规则。'],
      ['保存期限与管理', '本地记录保留至被覆盖或从当前运行环境清除。你可以在设置中修改偏好、在游戏内管理存档，也可以从游戏标题页或设置打开隐私政策，在末尾撤回同意。撤回后需重新同意才能进入游戏，已保存的进度仍保留。清除应用数据可能永久丢失记录，请先确认备份可用。'],
      ['未成年人和监护人', '未成年人请与监护人共同阅读本政策及用户协议，取得监护人同意后再游玩。未满十四周岁的玩家应由监护人陪同和指导。监护人可以通过下方联系方式咨询信息保护事宜。'],
      ['咨询与更新', '如需查询、更正或删除信息，或对本政策有疑问，请通过下方联系方式联系开发者。请勿发送身份证件、账号密码或完整存档。处理方式发生重要变化时，游戏会更新文档版本并重新征求同意。'],
    ],
  },
  terms: {
    title: '用户协议',
    sections: [
      ['试玩内容', '本版本提供免费的单机棒球经营与比赛体验，无广告、无内购。试玩期间可能调整玩法、兼容性及开放安排，请留意商店公告。'],
      ['参与方式', '请遵守 TapTap 平台规则和防沉迷安排。未成年人请在监护人的陪同和指导下阅读并同意本协议，合理安排游戏时间。'],
      ['使用与分享', '你可以在个人设备上体验游戏。请尊重他人的隐私与作品权利，勿发布含有他人个人信息的图片或备份，也不要将游戏资源拆分后擅自再发行。'],
      ['存档与退出', '进度保存在当前运行环境，普通安装版与 TapPlay 的本地存档不会自动互通。更换设备、清除数据或卸载前，请确认是否有可用的备份。运行中退出可能丢失尚未保存的进度。'],
      ['问题反馈', '如遇异常，请提供设备型号、游戏版本与复现步骤，并遮挡截图中的个人信息。你可以通过下方联系方式咨询试玩及协议事项。'],
    ],
  },
} as const;
export type TrialDocument = keyof typeof TRIAL_DOCUMENTS;

type ConsentStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export function readTrialConsent(store?: ConsentStore): 'accepted' | 'ask' | 'unavailable' {
  try {
    return (store ?? window.localStorage).getItem(TRIAL_CONSENT_KEY) === TRIAL_POLICY_VERSION
      ? 'accepted' : 'ask';
  } catch {
    return 'unavailable';
  }
}

// Verify the result, including on WebViews where writes can fail silently.
export function setTrialConsent(accept: boolean, store?: ConsentStore): boolean {
  try {
    const target = store ?? window.localStorage;
    if (accept) target.setItem(TRIAL_CONSENT_KEY, TRIAL_POLICY_VERSION);
    else target.removeItem(TRIAL_CONSENT_KEY);
    return target.getItem(TRIAL_CONSENT_KEY) === (accept ? TRIAL_POLICY_VERSION : null);
  } catch {
    return false;
  }
}
