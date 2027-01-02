import React, { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { IS_TAPTAP } from '../channel';
import { audioEngine } from '../engine/audioEngine';
import { exitTapTrial } from '../tapBackup';
import {
  TRIAL_DOCUMENTS, TRIAL_METADATA, TRIAL_NAME, TRIAL_NOTICE, readTrialConsent, setTrialConsent,
  type TrialDocument,
} from '../trialPolicy';

const RevokeContext = createContext<null | (() => void)>(null);

function LegalReader({ page, close }: { page: TrialDocument; close: () => void }) {
  const doc = TRIAL_DOCUMENTS[page];
  const heading = useId();
  const revoke = useContext(RevokeContext);
  const [confirm, setConfirm] = useState(false);
  const [failed, setFailed] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const back = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement;
    back.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  function onKey(event: React.KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
    if (event.key !== 'Tab' || !panel.current) return;
    const controls = panel.current.querySelectorAll<HTMLElement>('button,[tabindex="0"]');
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  return createPortal(
    <div className="trial-overlay" onClick={event => event.stopPropagation()} onKeyDown={onKey}>
      <section className="trial-sheet trial-reader" ref={panel} role="dialog" aria-modal="true" aria-labelledby={heading}>
        <header className="trial-reader-head">
          <h2 id={heading}>{doc.title}</h2>
          <button type="button" ref={back} className="trial-control" onClick={close}>返回</button>
        </header>
        <div className="trial-copy" tabIndex={0} role="region" aria-label={doc.title + '正文'}>
          <p className="trial-note">{TRIAL_NAME} · {TRIAL_NOTICE}</p>
          {doc.sections.map(([title, text]) => (
            <section key={title}><h3>{title}</h3><p>{text}</p></section>
          ))}
          <footer>{TRIAL_METADATA.map(line => <p key={line}>{line}</p>)}</footer>
          {page === 'privacy' && revoke && (confirm ? (
            <div className="trial-confirm">
              <p>撤回后将离开游戏，尚未保存的进度可能丢失。已保存的存档会保留。</p>
              <button type="button" className="trial-control" onClick={() => { setConfirm(false); setFailed(false); }}>取消</button>
              <button type="button" className="trial-control trial-primary"
                onClick={() => { if (setTrialConsent(false)) revoke(); else setFailed(true); }}>确认撤回</button>
              {failed && <p role="alert">未能更新同意记录，请检查本地存储后重试。</p>}
            </div>
          ) : <button type="button" className="trial-control" onClick={() => setConfirm(true)}>撤回同意</button>)}
        </div>
      </section>
    </div>, document.body,
  );
}

export function TrialLegalLinks() {
  const [page, setPage] = useState<TrialDocument | null>(null);
  if (!IS_TAPTAP) return null;
  return (
    <div className="trial-links">
      <button type="button" onClick={() => setPage('privacy')}>隐私政策</button>
      <span aria-hidden="true">·</span>
      <button type="button" onClick={() => setPage('terms')}>用户协议</button>
      {page && <LegalReader page={page} close={() => setPage(null)} />}
    </div>
  );
}

export function TrialPrivacyGate({ children }: { children: React.ReactNode }) {
  const [stage, setStage] = useState<ReturnType<typeof readTrialConsent> | 'declined'>(() => readTrialConsent());
  if (stage === 'accepted') {
    function revoke() {
      setStage('ask');
      audioEngine.stopBgm();
      audioEngine.stopVoice();
    }
    return <RevokeContext.Provider value={revoke}>{children}</RevokeContext.Provider>;
  }

  function decline() {
    setStage('declined');
    // Browser and unsupported hosts remain on the declined screen.
    void Promise.resolve().then(() => exitTapTrial()).catch(() => undefined);
  }

  return (
    <main className="trial-welcome">
      <img className="trial-ballpark" src={import.meta.env.BASE_URL + 'assets/manga/ballpark-spring.webp'} alt="" />
      <section className="trial-sheet trial-card" aria-labelledby="trial-title">
        <p className="trial-note">{TRIAL_NAME} · {TRIAL_NOTICE}</p>
        {stage === 'declined' ? (
          <>
            <h1 id="trial-title">本次未进入游戏</h1>
            <p>你可以关闭此页面，或重新阅读并选择。已有存档会保留。</p>
            <button className="trial-control" type="button" onClick={() => setStage('ask')}>重新选择</button>
          </>
        ) : (
          <>
            <h1 id="trial-title">试玩前，请阅读</h1>
            <p>球队进度、音画设置和协议同意记录保存在本地。通过 TapPlay 游玩时，平台提供实名与防沉迷服务。未成年人请与监护人一起阅读并取得同意。</p>
            <TrialLegalLinks />
            {stage === 'unavailable' && <p role="alert">无法保存或读取同意记录。请检查本地存储后重试，避免丢失游戏进度。</p>}
            <div className="trial-actions">
              <button className="trial-control" type="button" onClick={decline}>不同意并退出</button>
              <button className="trial-control trial-primary" type="button"
                onClick={() => setStage(setTrialConsent(true) ? 'accepted' : 'unavailable')}>同意并进入</button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
