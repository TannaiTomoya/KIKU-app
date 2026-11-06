import './globals.css';

export const metadata = {
  title: 'KIKU — Interview Companion',
  description: '相手の経験に耳を傾け、仮説を育てる。個人のためのインタビュー支援アプリ。',
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#f7f8f5' };
export default function RootLayout({ children }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
