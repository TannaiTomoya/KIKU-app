'use client';

import { useEffect, useRef, useState } from 'react';
import { latToTileY, lonToTileX, mapConfig, tileRange } from './map-config';
import styles from './terrace-demo.module.css';

// 8テラスはOSM未掲載のため、市の資料にある「JR大更駅の西側」を目安に置く。
const destination = { label: '8テラス', lat: 39.9137, lon: 141.0999 };

const landmarks = [
  {
    id: 'ishigami',
    label: '道の駅 石神の丘付近',
    short: '道の駅 石神の丘',
    mark: 'A',
    lat: 39.96856,
    lon: 141.21381,
  },
  {
    id: 'route4',
    label: '国道4号線付近',
    short: '国道4号線',
    mark: 'B',
    lat: 39.92711,
    lon: 141.19492,
  },
  {
    id: 'numakunai',
    label: '沼宮内方面',
    short: '沼宮内方面',
    mark: 'C',
    lat: 39.96058,
    lon: 141.21728,
  },
  { id: 'unknown', label: '現在地が分からない', mark: '?' },
];

const tiles = tileRange(mapConfig);

function mapPosition({ lat, lon }) {
  const x = (lonToTileX(lon, mapConfig.zoom) - tiles.x0) / tiles.cols;
  const y = (latToTileY(lat, mapConfig.zoom) - tiles.y0) / tiles.rows;
  return { left: `${x * 100}%`, top: `${y * 100}%`, calloutLeft: x > 0.7 };
}

const abilities = [
  { id: 'view', label: '地図を見ることはできる' },
  { id: 'phone', label: 'URLを開くことが難しい' },
  { id: 'unsure', label: '操作できるか分からない' },
];

const steps = [
  '下の目印を1つ押す',
  '来館者の画面に、同じ場所が出るのを見る',
  '「これがあったら助かるか」を一言教えてください',
];

function Icon({ kind, ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {kind === 'phone' ? (
        <path d="M5 3h4l2 5-3 2a15 15 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2C10 21 3 14 3 5a2 2 0 0 1 2-2Z" />
      ) : kind === 'screen' ? (
        <>
          <rect x="3" y="3" width="18" height="13" rx="2" />
          <path d="M8 21h8M12 16v5" />
        </>
      ) : kind === 'mobile' ? (
        <>
          <rect x="6" y="2" width="12" height="20" rx="3" />
          <path d="M11 18h2" />
        </>
      ) : (
        <>
          <path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5ZM9 3v16M15 5v16" />
          <circle cx="15" cy="10" r="2.5" fill="currentColor" stroke="none" />
        </>
      )}
    </svg>
  );
}

function RealMap({ selected, name, visitor = false }) {
  const idle = !selected || selected.id === 'unknown';
  const destinationPosition = mapPosition(destination);
  return (
    <figure
      className={`${styles.realMap} ${idle ? styles.mapIdle : ''}`}
      aria-label={`${name}の地図`}
    >
      <div className={styles.mapCanvas} style={{ aspectRatio: `${tiles.cols} / ${tiles.rows}` }}>
        <div className={styles.tiles} style={{ gridTemplateColumns: `repeat(${tiles.cols}, 1fr)` }}>
          {Array.from({ length: tiles.rows }, (_, row) =>
            Array.from({ length: tiles.cols }, (_, col) => {
              const file = `${mapConfig.zoom}_${tiles.x0 + col}_${tiles.y0 + row}.png`;
              return (
                <img
                  key={file}
                  src={`${mapConfig.tileDir}/${file}`}
                  alt=""
                  width="256"
                  height="256"
                  draggable="false"
                />
              );
            }),
          )}
        </div>
        <span
          className={styles.destinationPin}
          style={{ left: destinationPosition.left, top: destinationPosition.top }}
        >
          <span className={styles.destinationDot} aria-hidden="true" />
          {destination.label}
        </span>
        {landmarks
          .filter((item) => item.id !== 'unknown')
          .map((item) => {
            const active = selected?.id === item.id;
            const position = mapPosition(item);
            return (
              <span
                key={item.id}
                className={`${styles.mapPin} ${active ? styles.activePin : ''} ${
                  active && visitor ? styles.pulse : ''
                } ${position.calloutLeft ? styles.calloutLeft : ''}`}
                style={{ left: position.left, top: position.top }}
                data-selected={active}
              >
                <span className={styles.pinMark}>{item.mark}</span>
                {active && <span className={styles.callout}>{item.short}</span>}
              </span>
            );
          })}
        {idle && visitor && (
          <p className={styles.mapOverlay}>受付が場所を選ぶと、ここに表示されます</p>
        )}
        <small className={styles.attribution}>
          ©{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            OpenStreetMap
          </a>{' '}
          contributors
        </small>
      </div>
    </figure>
  );
}

function sharedText(selected) {
  if (!selected) return { lead: '受付が指している場所', title: 'まだ選ばれていません', note: '' };
  if (selected.id === 'unknown')
    return {
      lead: '電話で現在地を確認しましょう',
      title: selected.label,
      note: '近くに見える建物や案内標識を、受付へお伝えください。',
    };
  return {
    lead: '受付が指している場所',
    title: selected.label,
    note: 'この目印で合っているか、受付へ口頭でお伝えください。',
  };
}

export default function TerraceDemo() {
  const [location, setLocation] = useState(null);
  const [ability, setAbility] = useState('view');
  const [tab, setTab] = useState('staff');
  const [toastVisible, setToastVisible] = useState(false);
  const [selectCount, setSelectCount] = useState(0);
  const [feedbackStarted, setFeedbackStarted] = useState(false);
  const tabsRef = useRef(null);
  const visitorTabRef = useRef(null);
  const feedbackRef = useRef(null);

  const selected = landmarks.find((item) => item.id === location) ?? null;
  const canView = ability === 'view';
  const step = !selected ? 1 : feedbackStarted ? 3 : 2;
  const shared = sharedText(selected);
  const phonePrompt = !selected
    ? '目印を選ぶと、ここに確認の言い方が出ます。'
    : selected.id === 'unknown'
      ? '「安全な場所に停車されていますか？ 近くに見える建物や案内標識はありますか？」'
      : `「今お話ししている場所は、${selected.label}で合っていますか？」`;

  useEffect(() => {
    if (!selectCount) return undefined;
    const tabs = tabsRef.current;
    if (tabs && getComputedStyle(tabs).display !== 'none') {
      const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
      tabs.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
      // 押した目印ボタンは受付タブごと非表示になるため、フォーカスを見えている操作へ移す。
      visitorTabRef.current?.focus({ preventScroll: true });
    }
    const timer = setTimeout(() => setToastVisible(false), 3000);
    return () => clearTimeout(timer);
  }, [selectCount]);

  function selectLandmark(id) {
    setLocation(id);
    setTab('visitor');
    setToastVisible(true);
    setSelectCount((count) => count + 1);
  }

  function goToFeedback() {
    setFeedbackStarted(true);
    feedbackRef.current?.scrollIntoView({ block: 'start' });
  }

  return (
    <main className={styles.demo}>
      <header className={styles.header}>
        <div className={styles.brandIcon}>
          <Icon kind="map" width="30" height="30" />
        </div>
        <h1>
          電話の道案内を、同じ地図で確かめる<span>（試作）</span>
        </h1>
      </header>

      <section className={styles.intro} aria-label="使い方">
        <p>
          受付で目印を選ぶと、来館者のスマホにも同じ場所が出ます。
          <br />
          電話で「その建物の前です」と、同じ地図を見ながら話せます。
        </p>
        <ol className={styles.steps}>
          {steps.map((text, index) => (
            <li
              key={text}
              aria-current={step === index + 1 ? 'step' : undefined}
              data-done={step > index + 1}
            >
              {text}
            </li>
          ))}
        </ol>
      </section>

      <div className={styles.tabs} ref={tabsRef} role="tablist" aria-label="表示する画面">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'staff'}
          aria-controls="staff-panel"
          onClick={() => setTab('staff')}
        >
          受付の画面
        </button>
        <button
          type="button"
          role="tab"
          ref={visitorTabRef}
          aria-selected={tab === 'visitor'}
          aria-controls="visitor-panel"
          onClick={() => setTab('visitor')}
        >
          来館者の画面
        </button>
      </div>

      <div className={styles.columns}>
        <section
          id="staff-panel"
          className={`${styles.panel} ${tab === 'staff' ? '' : styles.tabHidden}`}
          aria-labelledby="staff-heading"
        >
          <header className={styles.panelHeader}>
            <span className={styles.roleIcon}>
              <Icon kind="screen" />
            </span>
            <h2 id="staff-heading">受付の画面</h2>
          </header>
          <div className={styles.staffBody}>
            <fieldset className={styles.fieldset}>
              <legend className={styles.firstAction}>
                {selected ? 'ほかの目印も押してみてください' : 'まず、目印を1つ押してください'}
              </legend>
              <div className={styles.locationOptions}>
                {landmarks.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    className={styles.locationButton}
                    aria-pressed={location === item.id}
                    onClick={() => selectLandmark(item.id)}
                  >
                    <span className={styles.locationMark}>{item.mark}</span>
                    {item.label}
                    <span className={styles.selectedCheck} aria-hidden="true">
                      {location === item.id ? '✓' : ''}
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>

            <RealMap selected={selected} name="受付側" />
            <div className={styles.prompt}>
              <h3>
                <Icon kind="phone" width="17" height="17" />
                電話での確認例
              </h3>
              <p aria-live="polite" aria-atomic="true">
                {phonePrompt}
              </p>
            </div>
          </div>
        </section>

        <section
          id="visitor-panel"
          className={`${styles.panel} ${canView ? styles.visitorPanel : styles.phonePanel} ${
            tab === 'visitor' ? '' : styles.tabHidden
          }`}
          aria-labelledby="preview-heading"
        >
          <header className={styles.panelHeader}>
            <span className={styles.roleIcon}>
              <Icon kind={canView ? 'mobile' : 'phone'} />
            </span>
            <h2 id="preview-heading">{canView ? '来館者の画面' : '受付職員の電話案内補助'}</h2>
          </header>
          {canView ? (
            <div className={styles.visitorBody}>
              <p className={styles.safety}>
                <Icon kind="mobile" width="18" height="18" />
                <strong>運転中は画面を見ないでください。</strong>
              </p>
              <div
                className={`${styles.sharedLocation} ${
                  selected && selected.id !== 'unknown' ? styles.sharedActive : ''
                }`}
                aria-live="polite"
                aria-atomic="true"
              >
                <p>{shared.lead}</p>
                <h3>{shared.title}</h3>
                {shared.note && <span>{shared.note}</span>}
              </div>
              <RealMap selected={selected} name="来館者側" visitor />
            </div>
          ) : (
            <div className={styles.phoneBody}>
              <span className={styles.phoneIllustration}>
                <Icon kind="phone" width="35" height="35" />
              </span>
              <p className={styles.phoneEyebrow}>画面が開けなくても</p>
              <h3>いつもの電話案内を続ける</h3>
              <p className={styles.phoneReason}>
                {ability === 'phone'
                  ? 'URLを開くことが難しい方への案内です。'
                  : '操作できるか分からない間は、電話で確認します。'}
              </p>
              <div className={styles.phoneSteps}>
                <p>
                  <span>1</span>安全な場所に停車しているか確認する。
                </p>
                <p>
                  <span>2</span>見える建物・案内標識を口頭で伺う。
                </p>
                <p>
                  <span>3</span>受付が確認できる情報で案内を続ける。
                </p>
              </div>
              <div className={styles.phoneSelection} aria-live="polite" aria-atomic="true">
                <span>受付が確認中の場所</span>
                <strong>{selected ? selected.label : 'まだ選ばれていません'}</strong>
              </div>
            </div>
          )}
        </section>
      </div>

      {selected && (
        <div className={styles.demoNav}>
          {tab === 'visitor' && (
            <button type="button" className={styles.backButton} onClick={() => setTab('staff')}>
              受付の画面に戻って、ほかの目印も押す
            </button>
          )}
          <button type="button" className={styles.nextButton} onClick={goToFeedback}>
            感想を伝える
          </button>
        </div>
      )}

      <p className={`${styles.toast} ${toastVisible ? styles.toastShow : ''}`} role="status">
        {toastVisible ? '来館者の画面にも表示されました' : ''}
      </p>

      <section className={styles.feedback} aria-labelledby="feedback-heading" ref={feedbackRef}>
        <h2 id="feedback-heading">
          <span className={styles.feedbackStep} aria-hidden="true">
            3
          </span>
          一言教えてください
        </h2>
        <ol className={styles.questions}>
          <li>最近、電話で道を聞かれたのはいつですか？ その方はどこで迷っていましたか？</li>
          <li>この画面では足りない情報は何ですか？</li>
        </ol>
        <label htmlFor="answer-note" className={styles.noteField}>
          回答メモ
          <textarea
            id="answer-note"
            autoComplete="off"
            aria-describedby="note-retention"
            placeholder="相手の言葉と、こちらの解釈は行を分けて記入"
            onChange={() => setFeedbackStarted(true)}
          />
        </label>
        <p id="note-retention" className={styles.noteHint}>
          保存されません。
        </p>
      </section>

      <details className={styles.more}>
        <summary>電話の相手は、どんな状態ですか？</summary>
        <div className={styles.abilityOptions}>
          {abilities.map((item) => (
            <button
              type="button"
              key={item.id}
              className={styles.abilityButton}
              aria-pressed={ability === item.id}
              onClick={() => setAbility(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className={styles.moreStatus} role="status">
          {canView ? '' : '来館者の画面が電話案内モードになりました。'}
        </p>
      </details>

      <details className={styles.more}>
        <summary>このデモについて</summary>
        <ul className={styles.aboutList}>
          <li>
            動作イメージです。実際の別端末とはまだつながっていません（この画面の中だけで動きます）。
          </li>
          <li>実際の道路案内には使わないでください。経路は表示しません。</li>
          <li>メモは保存・送信されません。再読み込みやページ移動で消えます。</li>
          <li>
            地図：OpenStreetMap（{mapConfig.capturedAt}
            時点）。8テラスの位置は大更駅西側の目安、国道4号線のピンは仮置きです。
          </li>
          <li>
            課題と解決策を確かめるための試作です。導入の合意や効果の実証を示すものではありません。
          </li>
        </ul>
      </details>
    </main>
  );
}
