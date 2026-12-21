import './globals.css';

export const metadata = {
  icons: { icon: '/mark.svg' },
  title: 'KIKU 2 — 面談ノート',
  appleWebApp: { title: 'KIKU 2' },
  description:
    '質問の準備から面談の記録、振り返り、比較まで。自分で聞いた言葉を次の一問につなぐ面談ノート。',
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#faf9f6' };
export default function RootLayout({ children }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
