import './globals.css';

export const metadata = {
  icons: { icon: '/mark.svg' },
  title: 'KIKU 2 — 面談ノート',
  appleWebApp: { title: 'KIKU 2' },
  description:
    '質問の準備から面談の記録、振り返り、比較まで。自分で聞いた言葉を次の一問につなぐ面談ノート。',
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#faf9f6' };
// Run before hydration. Keep the one-use fragment in memory only until the
// device's local store is checked. Never hand it to the router or a request URL.
const capturePair = `(function () {
  function capture() {
    if (!location.hash.startsWith('#pair=')) return;
    var fragment = location.hash;
    history.replaceState(history.state, '', location.pathname + location.search);
    if (window.top !== window || location.pathname !== '/' || location.search) return;
    window.takeKikuPair = function () {
      delete window.takeKikuPair;
      return fragment;
    };
    window.dispatchEvent(new Event('kiku-pair'));
  }
  capture();
  window.addEventListener('hashchange', capture);
})();`;

export default function RootLayout({ children }) {
  return (
    <html lang="ja">
      <head>
        <meta name="referrer" content="no-referrer" />
        <script dangerouslySetInnerHTML={{ __html: capturePair }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
