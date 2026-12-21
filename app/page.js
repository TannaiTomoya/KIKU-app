'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPracticeSession } from '../lib/practice.js';
import Header from '../components/Header.js';
import { SyncPanel, useSync } from '../components/Sync.js';
import { Records, Compare } from '../components/Library.js';
import Preparation from '../components/Preparation.js';
import Interview from '../components/Interview.js';
import Review from '../components/Review.js';
import { Button, Icon, Modal } from '../components/ui.js';
import {
  STORAGE_KEY,
  clearStore,
  createSession,
  defaultPreparation,
  deleteSession,
  emptyStore,
  formatDate,
  followUpDraft,
  goToReview,
  readStore,
  toMarkdown,
  updateStoredSession,
  writeStore,
} from '../lib/session.js';

function download(text, filename, type = 'text/markdown;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Home() {
  const [data, setData] = useState(emptyStore);
  const dataRef = useRef(data);
  const [ready, setReady] = useState(false);
  const [activeId, setActiveId] = useState(null);
  const [tab, setTab] = useState('prepare');
  const [saveError, setSaveError] = useState('');
  const [locked, setLocked] = useState(false);
  const lockedRef = useRef(false);
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState(null);
  const [copyFallback, setCopyFallback] = useState('');
  const [externalChange, setExternalChange] = useState(false);
  const dirtyRef = useRef(false);
  const savedRaw = useRef(null);
  const stopForConflict = useCallback(() => {
    lockedRef.current = true;
    setLocked(true);
    setExternalChange(true);
    setModal((m) => (['reset', 'deleteAll', 'deleteOne', 'reuse'].includes(m?.type) ? null : m));
    setSaveError(
      '別のタブで保存データが変更されました。この画面の記録を書き出してから、最新データを読み込んでください。',
    );
  }, []);

  const load = useCallback((resume = true) => {
    let result;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      savedRaw.current = raw;
      result = readStore({ getItem: () => raw });
    } catch {
      result = {
        data: null,
        error: 'ブラウザの保存領域を利用できません。ブラウザの設定を確認してください。',
      };
    }
    lockedRef.current = !!result.error;
    setLocked(!!result.error);
    setSaveError(result.error || '');
    if (result.data) {
      dataRef.current = result.data;
      setData(result.data);
      dirtyRef.current = false;
      setActiveId(
        resume
          ? result.data.activeSessionId === undefined
            ? result.data.sessions.find((s) => s.status === 'active')?.id || null
            : result.data.activeSessionId
          : null,
      );
    }
    setReady(true);
    setExternalChange(false);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    const handleStorage = (e) => {
      if (e.storageArea === window.localStorage && (e.key === STORAGE_KEY || e.key === null))
        stopForConflict();
    };
    const beforeUnload = (e) => {
      if (dirtyRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('beforeunload', beforeUnload);
    };
  }, [stopForConflict]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  function commit(next, { transactional = false } = {}) {
    if (!ready || lockedRef.current) return false;
    if (!transactional) {
      dataRef.current = next;
      setData(next);
      dirtyRef.current = true;
    }
    try {
      if (window.localStorage.getItem(STORAGE_KEY) !== savedRaw.current) {
        stopForConflict();
        return false;
      }
      savedRaw.current = writeStore(window.localStorage, next);
      dataRef.current = next;
      setData(next);
      setSaveError('');
      dirtyRef.current = false;
      return true;
    } catch (error) {
      setSaveError(
        `保存できませんでした。画面の入力は保持しています。記録を書き出して保管してください。${error.message}`,
      );
      return false;
    }
  }
  const cloud = useSync({
    data,
    dataRef,
    lockedRef,
    savedRaw,
    dirtyRef,
    ready,
    commit,
    setActiveId,
    setNotice,
    paused: Boolean(modal) || locked || Boolean(saveError),
  });
  const session = data.sessions.find((s) => s.id === activeId);
  const screen = session?.phase || 'preparation';
  function updateSession(next) {
    const current = dataRef.current.sessions.find((s) => s.id === next.id);
    if (!current) return false;
    return commit(updateStoredSession(dataRef.current, next));
  }
  function startPractice(scenario) {
    const next = createPracticeSession(scenario);
    if (
      !commit(
        {
          ...dataRef.current,
          activeSessionId: next.id,
          sessions: [next, ...dataRef.current.sessions],
        },
        { transactional: true },
      )
    )
      return;
    setActiveId(next.id);
    setTab('prepare');
    window.scrollTo(0, 0);
  }
  function finishInterview() {
    const current = dataRef.current.sessions.find((s) => s.id === activeId);
    if (current) {
      updateSession(goToReview(current));
      window.scrollTo(0, 0);
    }
  }
  function openHome(destination = 'prepare') {
    if (ready && !lockedRef.current && dataRef.current.activeSessionId !== null)
      commit({ ...dataRef.current, activeSessionId: null });
    setActiveId(null);
    setTab(destination);
    window.scrollTo(0, 0);
  }
  function openRecord(id) {
    if (lockedRef.current || !dataRef.current.sessions.some((s) => s.id === id)) return;
    commit({ ...dataRef.current, activeSessionId: id });
    setActiveId(id);
    setTab('prepare');
    window.scrollTo(0, 0);
  }
  function reuseQuestion(record) {
    const draft = followUpDraft(record);
    if (draft) setModal({ type: 'reuse', draft });
  }
  function recoveryMarkdown() {
    const current = dataRef.current;
    return `# KIKU 未保存内容の退避\n\n## 準備下書き\n\n\`\`\`json\n${JSON.stringify(current.preparation, null, 2)}\n\`\`\`\n\n${current.sessions.map(toMarkdown).join('\n\n---\n\n')}`;
  }
  function exportSession() {
    const current = dataRef.current.sessions.find((s) => s.id === activeId);
    if (current) {
      download(
        toMarkdown(current),
        `KIKU-${current.createdAt.slice(0, 10)}-${current.id.slice(0, 8)}.md`,
      );
      setNotice('Markdown のダウンロードを開始しました');
    }
  }
  async function copySession() {
    const current = dataRef.current.sessions.find((s) => s.id === activeId);
    if (!current) return;
    const markdown = toMarkdown(current);
    try {
      await navigator.clipboard.writeText(markdown);
      setNotice('面談記録をコピーしました');
    } catch {
      setCopyFallback(markdown);
      setModal({ type: 'copy' });
    }
  }
  function confirmDeletion() {
    if (lockedRef.current && modal.type !== 'reset') {
      setModal(null);
      return;
    }
    try {
      if (modal.type === 'deleteAll' || modal.type === 'reset') {
        if (externalChange || window.localStorage.getItem(STORAGE_KEY) !== savedRaw.current) {
          stopForConflict();
          return;
        }
        if (modal.type === 'deleteAll' && dataRef.current.sync) {
          const sync = dataRef.current.sync;
          if (
            !commit(
              { ...emptyStore(), sync: { ...sync, removed: sync.ids } },
              { transactional: true },
            )
          )
            return;
          setActiveId(null);
          setModal(null);
          setNotice('この端末から削除しました。同期の完了をご確認ください。');
          return;
        }
        clearStore(window.localStorage);
        savedRaw.current = null;
        const next = emptyStore();
        dataRef.current = next;
        setData(next);
        dirtyRef.current = false;
        lockedRef.current = false;
        setLocked(false);
        setExternalChange(false);
        setSaveError('');
        setActiveId(null);
        setNotice('KIKU の全記録と下書きを削除しました');
      } else if (modal.type === 'deleteOne') {
        if (!commit(deleteSession(dataRef.current, modal.id), { transactional: true })) return;
        setNotice('面談記録を削除しました');
      }
      setModal(null);
    } catch {
      setSaveError('削除できませんでした。ブラウザの保存設定を確認してください。');
    }
  }
  return (
    <div className="app-shell" inert={!ready}>
      <a className="skip-link" href="#main-content">
        本文へ移動
      </a>
      <Header
        tab={tab}
        count={data.sessions.length}
        navigate={openHome}
        sync={() => cloud.setOpen(true)}
        syncDisabled={!ready || locked || !!saveError}
        help={() => setModal({ type: 'guide' })}
        status={!ready ? '読み込み中' : saveError ? '保存を確認' : cloud.status}
        error={!!saveError || !!cloud.error || !!cloud.warning}
      />
      <div className="main-shell">
        <main id="main-content">
          {session?.mode === 'practice' && (
            <div className="practice-banner" role="status">
              <strong>練習モード・架空の面談</strong>
              <p>表示する回答例は架空です。実際の調査結果と区別して記録します。</p>
            </div>
          )}
          {saveError && (
            <div className="error-banner" role="alert">
              <Icon name="help" />
              <div>
                <strong>保存に関するお知らせ</strong>
                <p>{saveError}</p>
                <div className="error-actions">
                  <Button
                    variant="secondary small"
                    onClick={() => download(recoveryMarkdown(), 'KIKU-unsaved.md')}
                  >
                    画面に保持した全内容を書き出す
                  </Button>
                  <Button
                    variant="secondary small"
                    onClick={() => {
                      setCopyFallback(recoveryMarkdown());
                      setModal({ type: 'copy' });
                    }}
                  >
                    画面に保持した全内容をコピー
                  </Button>
                  {session && (
                    <Button variant="secondary small" onClick={exportSession}>
                      現在の記録を書き出す
                    </Button>
                  )}
                  {locked && (
                    <>
                      <Button
                        variant="secondary small"
                        onClick={() => {
                          try {
                            const raw = window.localStorage.getItem(STORAGE_KEY);
                            if (raw !== null)
                              download(
                                raw.replace(/K2\.[A-Za-z0-9_-]{43}/g, '[同期キー非表示]'),
                                'KIKU-recovery.json',
                                'application/json',
                              );
                            else setNotice('保存データが見つかりません');
                          } catch {
                            setNotice('保存データを取り出せませんでした');
                          }
                        }}
                      >
                        保存データを退避
                      </Button>
                      <span>
                        退避ファイルには面談本文が含まれます。同期キーは別に保管してください。
                      </span>
                      <Button
                        variant="secondary small"
                        onClick={() => {
                          if (dirtyRef.current) setModal({ type: 'reload' });
                          else load();
                        }}
                      >
                        最新データを読み込む
                      </Button>
                      {!externalChange && (
                        <Button variant="text danger" onClick={() => setModal({ type: 'reset' })}>
                          保存データを削除して再開
                        </Button>
                      )}
                    </>
                  )}
                  {!locked && (
                    <Button
                      variant="secondary small"
                      onClick={() => {
                        if (commit(dataRef.current)) setNotice('保存できました');
                      }}
                    >
                      保存を再試行
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
          <div className={locked ? 'locked-content' : ''} inert={locked ? true : undefined}>
            {!session && tab === 'compare' ? (
              <Compare
                sessions={data.sessions}
                onOpen={openRecord}
                onReuse={reuseQuestion}
                onPrepare={() => openHome()}
              />
            ) : !session && tab === 'records' ? (
              <Records
                sessions={data.sessions}
                onOpen={openRecord}
                onDelete={(id) => setModal({ type: 'deleteOne', id })}
                onReuse={reuseQuestion}
                onPrepare={() => openHome()}
                onCompare={() => openHome('compare')}
              />
            ) : !session ? (
              <Preparation
                preparation={data.preparation}
                onChange={(preparation) => commit({ ...dataRef.current, preparation })}
                onPractice={startPractice}
                onStart={() => {
                  const s = createSession(dataRef.current.preparation);
                  if (
                    !commit(
                      {
                        ...dataRef.current,
                        ...(dataRef.current.sync
                          ? {
                              sync: {
                                ...dataRef.current.sync,
                                ids: [...dataRef.current.sync.ids, s.id],
                              },
                            }
                          : {}),
                        activeSessionId: s.id,
                        sessions: [s, ...dataRef.current.sessions],
                        preparation: {
                          ...defaultPreparation,
                          category: s.category,
                          topic: s.topic,
                          audience: s.audience || '',
                          customTopic:
                            s.topic === 'custom'
                              ? dataRef.current.preparation.customTopic || ''
                              : '',
                          duration: s.duration,
                          difficulty: s.difficulty,
                        },
                      },
                      { transactional: true },
                    )
                  )
                    return;
                  setActiveId(s.id);
                  setTab('prepare');
                  window.scrollTo(0, 0);
                }}
                storageReady={ready && !locked}
              />
            ) : screen === 'interview' ? (
              <Interview
                key={session.id}
                session={session}
                onUpdate={updateSession}
                onFinish={finishInterview}
                onRestart={() => startPractice(session.practiceScenario)}
                onSave={() => {
                  if (commit(dataRef.current))
                    setNotice(`途中まで保存しました（${formatDate(new Date().toISOString())}）`);
                }}
              />
            ) : (
              <Review
                session={session}
                onUpdate={updateSession}
                onComplete={() => {
                  const current = dataRef.current.sessions.find((s) => s.id === activeId);
                  if (updateSession({ ...current, status: 'completed' })) {
                    setNotice('振り返りを保存しました。おつかれさまでした。');
                    openHome('records');
                  }
                }}
                onExport={exportSession}
                onCopy={copySession}
                onHome={() => openHome()}
              />
            )}
          </div>
          <footer className="privacy-footer">
            <Icon name="shield" size={16} />
            <p>
              {data.sync
                ? '同期対象の面談は、同じキーの端末にも保存されます。'
                : '入力内容はこのブラウザ内に保存されます。'}
              同じブラウザを使う人は記録の閲覧・変更・削除ができます。
              <br />
              本人の許可なく個人情報を記録しないでください。大切な記録は Markdown
              で手元にも保存してください。
            </p>
            {!session && tab !== 'compare' && (
              <Button
                variant="text danger"
                type="button"
                disabled={!ready || locked}
                icon="trash"
                onClick={() => setModal({ type: 'deleteAll' })}
              >
                全記録を削除
              </Button>
            )}
          </footer>
        </main>
      </div>
      {cloud.open && !locked && (
        <SyncPanel key={cloud.arrival || 'manual'} controller={cloud} data={data} />
      )}
      {notice && (
        <div className="toast" role="status">
          <Icon name="check" size={18} />
          {notice}
        </div>
      )}
      {modal && (
        <Modal
          title={
            modal.type === 'reuse'
              ? '次の面談を準備しますか？'
              : modal.type === 'guide'
                ? 'KIKU の使い方'
                : modal.type === 'copy'
                  ? 'Markdown をコピー'
                  : modal.type === 'reload'
                    ? '未保存内容を破棄して読み込みますか？'
                    : modal.type === 'deleteOne'
                      ? 'この面談記録を削除しますか？'
                      : 'KIKU の全記録を削除しますか？'
          }
          onClose={() => setModal(null)}
        >
          {modal.type === 'reuse' ? (
            <>
              <blockquote>{modal.draft.opening}</blockquote>
              <p>
                準備中の下書きを、この面談の相手・テーマ・仮説と次の一問で置き換えます。更新後の仮説があればそちらを使います。前の回答は引き継ぎません。
              </p>
              <div className="modal-actions">
                <Button variant="secondary" onClick={() => setModal(null)}>
                  キャンセル
                </Button>
                <Button
                  disabled={locked}
                  onClick={() => {
                    if (
                      commit(
                        { ...dataRef.current, activeSessionId: null, preparation: modal.draft },
                        { transactional: true },
                      )
                    ) {
                      setTab('prepare');
                      setActiveId(null);
                      window.scrollTo(0, 0);
                      setNotice('次の一問を下書きに引き継ぎました');
                    }
                    setModal(null);
                  }}
                >
                  下書きに反映
                </Button>
              </div>
            </>
          ) : modal.type === 'guide' ? (
            <div className="guide-content">
              <p>KIKU は、相手の経験を理解し、自分の仮説を更新するための面談の相棒です。</p>
              <ol>
                <li>
                  <strong>面談前：</strong>対象・仮説・時間を選び、声かけの台本を確認。
                </li>
                <li>
                  <strong>面談中：</strong>
                  一つずつ質問し、言葉をそのままメモ。回答の種類を選ぶと追加の質問を表示します。
                </li>
                <li>
                  <strong>振り返り：</strong>発言と解釈、言葉と行動を分け、矛盾する証拠も残します。
                </li>
                <li>
                  <strong>面談を比較</strong>
                  　練習を除く最大3件で発言と判断を照らし合わせます。「この質問で準備」で次の面談につなげます。
                </li>
              </ol>
              <p>
                全問の回答は不要です。「困っていない」も正常な成果です。回答を断られたら、その場で深掘りを止めましょう。
              </p>
              <p>紹介は本人同士の同意が前提です。約束と実際の紹介は区別して記録します。</p>
              <p className="subtle">
                録音・撮影・音声認識・AI解析はありません。ブラウザのデータ削除やプライベートブラウズ終了で、記録が失われる場合があります。
              </p>
              <Button onClick={() => setModal(null)}>使い方を閉じる</Button>
            </div>
          ) : modal.type === 'reload' ? (
            <>
              <p>
                この画面の未保存内容は最新データに置き換わります。必要な内容を先に退避してください。
              </p>
              <Button
                variant="secondary"
                onClick={() => {
                  setCopyFallback(recoveryMarkdown());
                  setModal({ type: 'copy' });
                }}
              >
                未保存内容を表示してコピー
              </Button>
              <Button
                variant="secondary"
                onClick={() => download(recoveryMarkdown(), 'KIKU-unsaved.md')}
              >
                未保存内容をダウンロード
              </Button>
              <div className="modal-actions">
                <Button variant="secondary" onClick={() => setModal(null)}>
                  キャンセル
                </Button>
                <Button
                  onClick={() => {
                    load();
                    setModal(null);
                  }}
                >
                  未保存内容を破棄して読み込む
                </Button>
              </div>
            </>
          ) : modal.type === 'copy' ? (
            <>
              <p>クリップボードを利用できませんでした。以下の内容を選択してコピーできます。</p>
              <label className="sr-only" htmlFor="copy-fallback">
                Markdown 全文
              </label>
              <textarea
                id="copy-fallback"
                rows={12}
                value={copyFallback}
                readOnly
                onFocus={(e) => e.target.select()}
              />
              <Button onClick={() => setModal(null)}>閉じる</Button>
            </>
          ) : (
            <>
              <p>
                削除すると元に戻せません。
                {modal.type === 'deleteOne'
                  ? data.sync?.ids.includes(modal.id)
                    ? '同じキーの端末と同期先からも削除されます。'
                    : '必要な場合は、先に記録を開いて Markdown を保存してください。'
                  : data.sync && modal.type === 'deleteAll'
                    ? 'この端末の全記録と下書きを削除します。同期対象の面談は同期先とほかの端末からも削除されます。'
                    : '面談記録と準備中の下書きがすべて削除されます。同じブラウザの KIKU 以外のデータは削除しません。'}
              </p>
              <div className="modal-actions">
                <Button variant="secondary" onClick={() => setModal(null)}>
                  キャンセル
                </Button>
                <Button variant="danger-solid" icon="trash" onClick={confirmDeletion}>
                  削除する
                </Button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
