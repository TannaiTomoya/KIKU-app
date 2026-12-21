'use client';
import { Icon } from './ui.js';

const tabs = [
  ['prepare', 'prepare', '面談を準備'],
  ['records', 'note', '面談の記録'],
  ['compare', 'compare', '面談を比較'],
];

export default function Header({ tab, count, navigate, help, status, error }) {
  return (
    <header className="sidebar">
      <div className="header-inner">
        <button className="brand" onClick={() => navigate('prepare')} aria-label="KIKU 2 ホーム">
          <img src="/mark.svg" width="39" height="39" alt="" />
          KIKU 2
        </button>
        <nav aria-label="メインナビゲーション">
          {tabs.map(([id, icon, label]) => (
            <button
              key={id}
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => navigate(id)}
            >
              <Icon name={icon} size={18} />
              <span>{label}</span>
              {id === 'records' && count > 0 && <small>{count}</small>}
            </button>
          ))}
        </nav>
        <div className="header-side">
          <span className={error ? 'storage-status error' : 'storage-status'}>
            <Icon name={error ? 'help' : 'lock'} size={15} />
            {status}
          </span>
          <button onClick={help} className="guide-button" aria-label="KIKU の使い方">
            <Icon name="help" size={19} />
            <span>使い方</span>
          </button>
        </div>
      </div>
    </header>
  );
}
