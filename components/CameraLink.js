'use client';
import { useState, useEffect } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { issuePair } from '../lib/pair.js';
import { Button, Icon } from './ui.js';

export function CameraLink({ syncKey, onBack }) {
  const [version, setVersion] = useState(0);
  const [url, setURL] = useState('');
  const [error, setError] = useState('');
  const [remaining, setRemaining] = useState(120);

  useEffect(() => {
    let disposed = false,
      issued,
      timer;
    // Start counting before the request so slow delivery can't extend the validity window.
    const end = Date.now() + 120000;
    function stop() {
      if (disposed) return;
      disposed = true;
      clearInterval(timer);
      window.removeEventListener('pagehide', expire);
      // Revocation is best effort when leaving the page. The API always enforces expiry.
      issued?.cancel().catch(() => {});
    }
    function expire() {
      stop();
      setURL('');
      setRemaining(0);
    }
    const tick = () => {
      const seconds = Math.ceil((end - Date.now()) / 1000);
      if (seconds <= 0) return expire();
      setRemaining(seconds);
    };
    window.addEventListener('pagehide', expire);
    async function begin() {
      await Promise.resolve();
      if (disposed) return;
      try {
        const pair = await issuePair(syncKey, window.location.origin);
        if (disposed) {
          await pair.cancel();
          return;
        }
        issued = pair;
        tick();
        if (disposed) return;
        setURL(pair.url);
        timer = setInterval(tick, 1000);
      } catch {
        if (!disposed)
          setError(
            'QRコードを発行できませんでした。ネット接続と同期の設定を確認してから、もう一度お試しください。',
          );
      }
    }
    begin();
    return stop;
  }, [syncKey, version]);

  return (
    <div className="sync-qr camera-link">
      <h3>スマホの標準カメラで読み取る</h3>
      <p>
        表示されたリンクをタップすると、KIKU
        2が開いて自動で同期します。接続が終わるまで、この画面を開いておいてください。
      </p>
      {error || !remaining ? (
        <>
          <p role="alert">{error || 'QRコードの有効時間が終了しました。'}</p>
          <Button
            onClick={() => {
              setURL('');
              setRemaining(120);
              setError('');
              setVersion((n) => n + 1);
            }}
          >
            新しいQRコードを表示
          </Button>
        </>
      ) : url ? (
        <>
          <QRCodeCanvas
            aria-label="標準カメラ用QRコード"
            role="img"
            value={url}
            size={285}
            marginSize={4}
            level="M"
          />
          <div className="pair-timer" role="timer">
            <Icon name="clock" size={16} />
            1回限り　あと{Math.floor(remaining / 60)}分{String(remaining % 60).padStart(2, '0')}秒
          </div>
        </>
      ) : (
        <p role="status">接続用のQRコードを準備しています…</p>
      )}
      <p className="qr-caution">
        最初に開いた端末で、同期中の面談を閲覧・変更・削除できます。コードやリンクを他の人に渡さないでください。
      </p>
      <Button variant="secondary" onClick={onBack}>
        QRコードを閉じる
      </Button>
      <small>
        閉じると未使用のコードの取消を要求します。通信が切れても発行から2分で無効になります。
      </small>
    </div>
  );
}
