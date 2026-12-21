'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { readSyncQR, syncQRValue } from '../lib/sync-qr.js';
import { Button } from './ui.js';

const duration = 120000;

export function SyncQR({ syncKey, onBack, onConnect }) {
  const videoRef = useRef(null);
  const [message, setMessage] = useState('カメラの使用を許可してください。');
  const display = syncKey !== undefined;
  const value = display ? syncQRValue(syncKey) : null;
  const leave = useEffectEvent((error) => onBack(error));
  const connect = useEffectEvent((key) => onConnect(key));

  useEffect(() => {
    const video = videoRef.current;
    let stopped = false,
      stream,
      timer,
      limit;
    const stop = () => {
      stopped = true;
      clearTimeout(timer);
      clearTimeout(limit);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', hide);
      stream?.getTracks().forEach((track) => track.stop());
      if (video) video.srcObject = null;
    };
    function hide(event) {
      if (document.hidden || event.type === 'pagehide') finish();
    }
    const finish = (error) => {
      if (stopped) return;
      stop();
      leave(error);
    };
    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia)
        return finish('このブラウザではカメラを利用できません。「キーで接続」をお使いください。');
      try {
        const camera = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' } },
        });
        if (stopped) {
          camera.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = camera;
        video.srcObject = stream;
        const [{ default: decode }] = await Promise.all([import('jsqr'), video.play()]);
        if (stopped) return;
        setMessage('枠の中にQRコード全体を入れてください。');
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        function scan() {
          if (stopped) return;
          if (document.hidden) return finish();
          try {
            const w = video.videoWidth,
              h = video.videoHeight;
            if (video.readyState >= 2 && w && h) {
              const side = Math.min(w, h);
              const size = Math.min(side, 560);
              if (canvas.width !== size || canvas.height !== size)
                canvas.width = canvas.height = size;
              ctx.drawImage(video, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
              const code = decode(ctx.getImageData(0, 0, size, size).data, size, size, {
                inversionAttempts: 'dontInvert',
              });
              if (code) {
                const key = readSyncQR(code.data);
                if (key) {
                  stop();
                  connect(key);
                  return;
                }
                setMessage('別のQRコードです。PCの「同期用QRコードを表示」を押してください。');
              }
            }
            timer = setTimeout(scan, 180);
          } catch {
            finish('カメラの映像を読み取れません。もう一度お試しください。');
          }
        }
        scan();
      } catch (e) {
        finish(
          e.name === 'NotAllowedError'
            ? 'カメラの使用が許可されていません。ブラウザの設定で許可するか「キーで接続」をお使いください。'
            : 'カメラを開始できません。ほかのアプリを閉じて再試行するか「キーで接続」をお使いください。',
        );
      }
    };
    limit = setTimeout(
      () =>
        finish(display ? undefined : '読み取りを終了しました。もう一度カメラを開いてください。'),
      duration,
    );
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', hide);
    if (document.hidden) finish();
    else if (!display) start();
    return stop;
  }, [display]);

  return (
    <div className="sync-qr">
      <h3>{display ? 'スマホで読み取って接続' : 'PCのQRコードを読み取る'}</h3>
      {display ? (
        <>
          <p>スマホでKIKU 2を開き、「端末間で同期」から「QRコードを読み取る」を押してください。</p>
          {value ? (
            <QRCodeCanvas
              aria-label="同期用QRコード"
              role="img"
              value={value}
              size={270}
              level="Q"
              marginSize={4}
            />
          ) : (
            <p role="alert">同期キーを確認できません。同期の設定をご確認ください。</p>
          )}
          <p className="qr-caution">
            このコードは同期キーと同じです。写真に撮ったり、他の人に見せたりしないでください。
          </p>
          <small>2分後に表示を隠します。キーは引き続き有効です。</small>
        </>
      ) : (
        <>
          <div className="qr-view">
            <video
              ref={videoRef}
              muted
              playsInline
              autoPlay
              aria-label="QRコードの読み取り用カメラ"
            />
          </div>
          <p role="status">{message}</p>
          <small>映像は端末内で読み取り、保存も送信もしません。</small>
        </>
      )}
      <Button variant="secondary" onClick={() => onBack()}>
        {display ? 'QRコードを隠す' : '読み取りをやめる'}
      </Button>
    </div>
  );
}
