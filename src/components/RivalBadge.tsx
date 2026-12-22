import { isLifelongRivalSchool } from '../data/rivals';

export function RivalBadge({ school, mode }: { school?: string; mode?: 'camp' | 'u18' }) {
  if (school && !isLifelongRivalSchool(school)) return null;
  return <small style={{ display: 'inline-block', background: '#871633', color: '#ffe1a1',
    border: '1px solid #dbac56', borderRadius: 6, padding: '2px 5px', fontSize: 11, lineHeight: 1.35, fontWeight: 800 }}>
    ⚔️ 一生之敌 · {mode === 'u18' ? '国家队限定并肩（不可挖入校队）' : '不可挖角'}
    {mode === 'camp' && '（仅可合宿切磋）'}
  </small>;
}
