import { useState } from 'react';
import type { GameState } from '../engine/types';
import { getAlumniMonthlyBonus, runAlumniMentorship, setAlumniGuestCoaches } from '../engine/dynastyEngine';
import { getPlayerOverall } from '../engine/protagonist';
import { TRAITS } from '../data/traits';
import { canRetireJersey, retireAlumniJersey } from '../engine/teammateBondEngine';
import { AWARDS } from '../engine/awardsEngine';

interface Props { state: GameState; onBack: () => void; onChange: () => void }

export function AlumniCoachModal({ state, onChange, onBack }: Props) {
  const { alumniRoster, guestCoachIds, mentorshipUsedYear } = state.dynasty;
  const bonus = getAlumniMonthlyBonus(state);
  const [student, setStudent] = useState(state.roster[0]?.id);
  const [mentor, setMentor] = useState('');
  const [message, setMessage] = useState('');
  const [year, setYear] = useState(0);
  const [honoree, setHonoree] = useState('');
  const [number, setNumber] = useState(0);
  const jerseys = state.retiredJerseys ?? [];
  const eligible = alumniRoster.filter(a => (!year || a.graduationYear === year) && canRetireJersey(state, a.player.id));
  const candidate = eligible.find(a => a.player.id === honoree)?.player;
  const hired = alumniRoster.filter(a => guestCoachIds.includes(a.player.id));
  const teacher = hired.find(a => a.player.id === mentor) ?? hired[0];
  const used = mentorshipUsedYear === state.year;
  const years = [...new Set(alumniRoster.map(a => a.graduationYear))].reverse();
  return <div className="modal-backdrop dynasty-overlay" onClick={onBack}>
    <section className="modal-panel dynasty-panel" role="dialog" aria-modal="true" aria-label="校友客座教练" onClick={e => e.stopPropagation()}>
      <header className="modal-header"><h2>校友客座教练 · 在聘 {hired.length}/2</h2>
        <button className="btn btn-sm btn-light" onClick={onBack}>返回</button></header>
      <div className="modal-body">
        <div className="dynasty-nav">
          <strong>每月 · 打击 +{bonus.points.batting}　投球 +{bonus.points.pitching}　战术 +{bonus.points.tactics}　全员 EXP +{bonus.exp}</strong>
          <select aria-label="毕业届别" value={year} onChange={e => setYear(Number(e.target.value))}>
            <option value={0}>全部 {alumniRoster.length} 人</option>
            {years.map(y => <option key={y} value={y}>第 {y} 届</option>)}
          </select>
        </div>
        {!alumniRoster.length && <p>进入百年王朝后，毕业球员将回到这里。每学年可邀请一位在聘教练传授绝技。</p>}
        {!!alumniRoster.length && <div className="retire-form">
          <strong>🏅 永久退役球衣 · {jerseys.length}/6</strong>
          <small>综合 ≥90 或获得年度大奖 · 同位置训练经验 +8%，属性上限 +1</small>
          {jerseys.length < 6 && <>
            <select aria-label="退役校友" value={candidate?.id ?? ''} onChange={e => setHonoree(e.target.value)}>
              <option value="">{eligible.length ? '选择传奇校友' : '暂无符合条件的校友'}</option>
              {eligible.map(({ player }) => <option key={player.id} value={player.id}>{player.name} · {player.position}</option>)}
            </select>
            <select aria-label="永久背号" value={number} onChange={e => setNumber(Number(e.target.value))}>
              <option value={0}>选择背号</option>
              {Array.from({ length: 99 }, (_, i) => i + 1).map(n =>
                <option key={n} value={n} disabled={jerseys.some(j => j.jerseyNumber === n)}>#{n}</option>)}
            </select>
            <button className="btn btn-sm btn-gold" disabled={!candidate || !number} onClick={() => {
              if (!candidate) return;
              const result = retireAlumniJersey(state, candidate.id, number);
              setMessage(result.message);
              setNumber(0);
              if (result.ok) { setHonoree(''); onChange(); }
            }}>永久退役{candidate && !!number && ' · ' + candidate.name + ' #' + number}</button>
          </>}
        </div>}
        <div className="dynasty-grid">
          {[...alumniRoster].reverse().filter(a => !year || year === a.graduationYear).map(({ player: p, graduationYear }) => {
            const active = guestCoachIds.includes(p.id);
            return <button key={p.id} className="dynasty-choice" aria-pressed={active} disabled={!active && hired.length >= 2}
              onClick={() => {
                const ids = active ? guestCoachIds.filter(id => id !== p.id) : [...guestCoachIds, p.id];
                if (setAlumniGuestCoaches(state, ids).ok) onChange();
              }}>
              <b>{p.name} · {p.position} <em>{active ? '解聘' : '聘任'}</em></b>
              <small>第 {graduationYear} 届 · OVR {getPlayerOverall(p, state.equipmentStars, state)} · {p.position === 'P' || p.isTwoWay ? '投球' : '打击'} +12</small>
              <small>{state.v4Gameplay.signatures[p.id]?.name ?? TRAITS.find(t => t.id === p.traits[0])?.name ?? '基础特训'}
                {p.awards?.map(a => ' · ' + AWARDS[a.id].label)}</small>
            </button>;
          })}
        </div>
      </div>
      <footer>
        <span role="status">{message || (used ? '本学年已传承' : '每年一次 · 绝技与 150 EXP')}</span>
        {!used && teacher && <>
          <select aria-label="传承教练" value={teacher.player.id} onChange={e => setMentor(e.target.value)}>
            {hired.map(a => <option key={a.player.id} value={a.player.id}>{a.player.name}</option>)}
          </select>→
          <select aria-label="传承学员" value={student} onChange={e => setStudent(e.target.value)}>
            {state.roster.map(p => <option key={p.id} value={p.id}>{p.name} · {p.position} · 高{p.grade}</option>)}
          </select>
          <button className="btn btn-sm btn-gold" onClick={() => {
            const result = runAlumniMentorship(state, teacher.player.id, student);
            setMessage(result.summary ?? result.error ?? '');
            if (result.ok) onChange();
          }}>传承绝技</button>
        </>}
      </footer>
    </section>
  </div>;
}
