'use client';
import { useEffect, useRef, useState } from 'react';
import { Button, Modal } from './ui.js';
import { SyncQR } from './SyncQR.js';
import { isRealSession, formatDate, STORAGE_KEY } from '../lib/session.js';
import { disconnect, newKey, synchronize } from '../lib/sync.js';

// Automatic checks run only on enrolled browsers. Always compare the live
// browser state again after awaiting a network request, even on the same tab.
export function useSync({
  data,
  dataRef,
  lockedRef,
  savedRaw,
  dirtyRef,
  ready,
  commit,
  setActiveId,
  setNotice,
  paused,
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [stamp, setStamp] = useState('');
  const [pending, setPending] = useState(false);
  const running = useRef(false);
  const latest = useRef(null);
  const accepted = useRef(null);
  const blocked = useRef(true);
  blocked.current = !ready || paused;
  const [revision, bump] = useState(0);
  async function run(options = {}, unlink = false) {
    if (running.current || blocked.current || lockedRef.current || dirtyRef.current) return false;
    let snapshot = dataRef.current;
    if (!snapshot.sync && !options.key) return false;
    const current = () =>
      !blocked.current &&
      !lockedRef.current &&
      !dirtyRef.current &&
      snapshot === dataRef.current &&
      localStorage.getItem(STORAGE_KEY) === savedRaw.current;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      if (!current()) throw Error('保存内容が変わりました。再読み込みしてからお試しください。');
      const plan = await synchronize(snapshot, options, current, (staged) => {
        if (JSON.stringify(staged) === JSON.stringify(snapshot)) return current();
        if (!current() || !commit(staged, { transactional: true })) return false;
        snapshot = staged;
        accepted.current = staged;
        return true;
      });
      if (!plan || !current()) {
        if (!snapshot.sync)
          throw Error('入力内容が変わりました。同期キーを保管し、接続し直してください。');
        accepted.current = null;
        bump((n) => n + 1);
        return false;
      }
      const proceed = unlink && !plan.conflicts && !warning;
      const next = proceed ? disconnect(plan.next) : plan.next;
      const changed = JSON.stringify(snapshot) !== JSON.stringify(next);
      if (changed) {
        if (!commit(next, { transactional: true }))
          throw Error('この端末に保存できません。同期キーを保管してください。');
        setActiveId(next.activeSessionId);
      }
      accepted.current = changed ? next : snapshot;
      setStamp(
        proceed
          ? ''
          : new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }),
      );
      setPending(false);
      if (proceed) {
        setOpen(false);
        setNotice('この端末の同期を解除しました');
        setWarning('');
      } else if (plan.conflicts) {
        const messages = [];
        if (unlink) messages.push('同期の解除を保留しました。');
        if (plan.deleteConflicts)
          messages.push(
            '別の端末で更新された面談の削除は反映していません。記録一覧で確認し、必要ならもう一度削除してください。',
          );
        if (plan.conflicts > plan.deleteConflicts)
          messages.push(
            '変更が重なった面談は同期先の内容を採用しました。この端末での編集分は別の記録として、同期を解除してもこの端末に残ります。',
          );
        setWarning(messages.join(''));
      } else if (changed && snapshot.sync && snapshot.activeSessionId && !next.activeSessionId)
        setNotice('別の端末でこの面談が削除されました。');
      return true;
    } catch (e) {
      setError(e.message || '同期できませんでした。記録は端末に残っています。');
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  latest.current = run;
  const connected = Boolean(data.sync);
  useEffect(() => {
    if (!connected || !ready || paused || accepted.current === data) return;
    setPending(true);
    const timer = setTimeout(() => latest.current(), 1500);
    return () => clearTimeout(timer);
  }, [data, connected, ready, paused, revision]);
  useEffect(() => {
    if (!connected || !ready) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') latest.current();
    };
    const timer = setInterval(refresh, 60000);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [connected, ready]);
  const status = !connected
    ? '端末間で同期'
    : busy
      ? '同期中…'
      : error || warning
        ? '同期を確認'
        : pending || !stamp
          ? '同期待ち'
          : '同期済み';
  return { open, setOpen, busy, error, setError, run, status, stamp, warning, setWarning };
}

export function SyncPanel({ data, controller }) {
  const { busy, run, error, setError, stamp, setOpen } = controller;
  const [enter, setEnter] = useState(false);
  const [key, setKey] = useState('');
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);
  const [kept, setKept] = useState(false);
  const [ids, setIds] = useState([]);
  const [unlink, setUnlink] = useState(false);
  const [qr, setQR] = useState(null);
  const [paired, setPaired] = useState(false);
  const sync = data.sync;
  const selectable = data.sessions.filter((s) => isRealSession(s) && !sync?.ids.includes(s.id));
  const close = () => {
    if (!busy) {
      setOpen(false);
      if (!sync) setError('');
    }
  };
  const secret = sync?.key || key;
  const openQR = (mode) => {
    setError('');
    setShow(false);
    setQR(mode);
  };
  // QR entry only connects. Never upload checked rows from another setup mode.
  async function connectFromQR(scannedKey) {
    if (sync || busy) return;
    setQR('connecting');
    setIds([]);
    setKey('');
    setKept(false);
    setCopied(false);
    const ok = await run({ key: scannedKey, include: [] });
    setQR(null);
    if (ok) setPaired(true);
  }
  if (qr === 'connecting')
    return (
      <Modal title="端末間の同期" onClose={close}>
        <p role="status">QRコードを読み取りました。同期先に接続しています…</p>
      </Modal>
    );
  if ((qr === 'display' && sync) || (qr === 'scan' && !sync))
    return (
      <Modal title="端末間の同期" onClose={close}>
        <SyncQR
          syncKey={sync?.key}
          onBack={(reason) => {
            setQR(null);
            if (reason) setError(reason);
          }}
          onConnect={connectFromQR}
        />
      </Modal>
    );
  const share = (
    <div className="sync-secret">
      <label>
        同期キー
        <input
          type="text"
          readOnly
          value={secret}
          onFocus={(e) => e.target.select()}
          spellCheck={false}
        />
      </label>
      <Button
        variant="secondary small"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(secret);
            setCopied(true);
          } catch {
            setError('キーを長押ししてコピーしてください。');
          }
        }}
      >
        {copied ? 'コピーしました' : 'キーをコピー'}
      </Button>
      <p>
        同じキーで接続した人は全ての同期記録を読み書きできます。自分の端末だけに渡し、安全な場所に保管してください。再発行はできません。
      </p>
    </div>
  );
  return (
    <Modal title="端末間の同期" onClose={close}>
      <div className="sync-panel">
        {error && (
          <p role="alert" className="sync-error">
            {error}
          </p>
        )}
        {sync ? (
          <>
            {paired && (
              <p className="qr-success" role="status">
                QRコードで接続しました。
              </p>
            )}
            <strong>
              同期対象 {sync.ids.length - sync.removed.length}件 {stamp && '・最終確認 ' + stamp}
            </strong>
            <p>
              同じキーの端末と、アプリを開いたときや編集後に同期します。切り替える前に「同期済み」を確認してください。
            </p>
            <Button icon="qr" disabled={busy} onClick={() => openQR('display')}>
              同期用QRコードを表示
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => run()}>
              今すぐ同期
            </Button>
            <button type="button" className="text-button" onClick={() => setShow(!show)}>
              {show ? 'キーを隠す' : '別の端末用に同期キーを表示'}
            </button>
            {show && share}
          </>
        ) : (
          <>
            <div className="qr-start">
              <strong>設定済みのPCとつなぐ</strong>
              <p>
                自分のPCのコードだけを読み取ってください。読み取ると接続し、以後の新しい面談を自動で同期します。この端末にある面談は送りません。
              </p>
              <Button icon="qr" disabled={busy} onClick={() => openQR('scan')}>
                QRコードを読み取る
              </Button>
            </div>
            <p>
              初めての方はPCで同期キーを作り、同期開始後に「同期用QRコードを表示」を押してください。
            </p>
            <div className="sync-choice">
              {[false, true].map((mode) => (
                <button
                  key={String(mode)}
                  type="button"
                  disabled={busy}
                  aria-pressed={enter === mode}
                  onClick={() => {
                    if (enter !== mode) {
                      setEnter(mode);
                      setKey('');
                      setError('');
                      setCopied(false);
                      setKept(false);
                    }
                  }}
                >
                  {mode ? 'キーで接続' : '初めて設定'}
                </button>
              ))}
            </div>
            {enter ? (
              <label>
                同期キーを入力
                <input
                  type="password"
                  autoComplete="off"
                  disabled={busy}
                  placeholder="K2. から始まるキー"
                  value={key}
                  onChange={(e) => setKey(e.target.value.trim())}
                />
              </label>
            ) : key ? (
              <>
                {share}
                <label className="sync-kept">
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={kept}
                    onChange={(e) => setKept(e.target.checked)}
                  />
                  同期キーを安全な場所に保管しました
                </label>
              </>
            ) : (
              <Button onClick={() => setKey(newKey())}>同期キーを作る</Button>
            )}
          </>
        )}
        <p className="subtle">
          同期中に始めた実面談は自動で対象になります。面談は端末で暗号化して保存先に送ります。下書き・練習は端末内だけに残ります。端末にキーと本文が残るため、共有端末では利用しないでください。
        </p>
        {selectable.length > 0 && (
          <>
            <strong>この端末から追加する面談</strong>
            <p className="subtle">
              選んだ記録だけを同期に加えます。未選択の記録はこの端末に残ります。
            </p>
            <div className="sync-list">
              {selectable.map((s) => (
                <label key={s.id}>
                  <input
                    type="checkbox"
                    checked={ids.includes(s.id)}
                    disabled={busy}
                    onChange={(e) =>
                      setIds(e.target.checked ? [...ids, s.id] : ids.filter((id) => id !== s.id))
                    }
                  />
                  <span>
                    {formatDate(s.createdAt)}　{s.topicLabel}
                    <br />
                    {s.originalHypothesis || s.questions[0].note || s.questions[0].text}
                  </span>
                </label>
              ))}
            </div>
          </>
        )}
        {busy && <p role="status">同期しています。完了までお待ちください。</p>}
        {controller.warning && (
          <div className="sync-secret" role="alert">
            <p>{controller.warning}</p>
            <Button variant="secondary" onClick={() => controller.setWarning('')}>
              確認しました
            </Button>
          </div>
        )}
        {(!sync || ids.length > 0) && (
          <Button
            disabled={busy || (!sync && (!key || (!enter && !kept)))}
            onClick={async () => {
              const ok = await run({ key: secret, create: !sync && !enter, include: ids });
              if (ok) {
                setIds([]);
                setShow(false);
                setKey('');
              }
            }}
          >
            {sync
              ? '選んだ面談を同期に追加'
              : enter
                ? 'このキーで接続する'
                : 'このキーで同期を始める'}
          </Button>
        )}
        {sync &&
          (!unlink ? (
            <button
              type="button"
              className="text-button danger"
              disabled={busy || !!controller.warning}
              onClick={() => setUnlink(true)}
            >
              この端末の同期を解除
            </button>
          ) : (
            <div className="sync-secret">
              <p>
                最後に同期してから、このブラウザのキーと同期した記録を消します。同期先には記録が残ります。未選択の記録や、編集が重なったときに作った端末専用のコピーはこの端末に残ります。再接続にはキーが必要です。
              </p>
              <Button variant="secondary" disabled={busy} onClick={() => setUnlink(false)}>
                戻る
              </Button>
              <Button
                variant="danger-solid"
                disabled={busy || !!controller.warning}
                onClick={() => run({}, true)}
              >
                同期を解除する
              </Button>
            </div>
          ))}
      </div>
    </Modal>
  );
}
