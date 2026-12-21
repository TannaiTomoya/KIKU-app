'use client';
import { useEffect, useRef, useId } from 'react';

const paths = {
  qr: (
    <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3v4m7-7v3m-3 4h3M6.5 6.5h.01m11 0h.01m-11 11h.01" />
  ),
  sync: <path d="M20 10a8 8 0 0 0-14-4L3 9m0 0V4m0 5h5m-4 5a8 8 0 0 0 14 4l3-3m0 0v5m0-5h-5" />,
  pen: <path d="M14 5l5 5M4 15 16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1Z" />,
  user: (
    <>
      <circle cx="12" cy="7.5" r="4" />
      <path d="M4 21v-2a8 6 0 1 1 16 0v2" />
    </>
  ),
  briefcase: (
    <>
      <rect x="2" y="7" width="20" height="14" rx="2" />
      <path d="M8 7V4q0-1 1-1h6q1 0 1 1v3M2 12q10 4 20 0M12 13v3" />
    </>
  ),
  prepare: (
    <>
      <path d="M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7" />
      <path d="m17 3 4 4-10 10-5 1 1-5z" />
    </>
  ),
  compare: (
    <>
      <rect x="3" y="4" width="7" height="16" rx="1.4" />
      <rect x="14" y="4" width="7" height="16" rx="1.4" />
    </>
  ),
  play: (
    <>
      <circle cx="12" cy="12" r="9.4" />
      <path d="m10 8 6 4-6 4Z" fill="currentColor" strokeWidth="1" />
    </>
  ),
  chevron: <path d="m6 9 6 6 6-6" />,
  idea: (
    <>
      <path d="M9 17c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9zm1 4h4M12 17v-6m-2-2 2 2 2-2" />
    </>
  ),
  search: (
    <>
      <circle cx="10" cy="10" r="7" />
      <path d="m16 16 5 5" />
    </>
  ),
  lock: (
    <>
      <rect x="4" y="10" width="16" height="11" rx="3" />
      <path d="M7 10V7a5 5 0 1 1 10 0v3M12 14v3" />
    </>
  ),
  note: (
    <>
      <rect x="5" y="3" width="15" height="18" rx="2" />
      <path d="M3 7h4M3 12h4M3 17h4M11 8h5M11 12h4" />
    </>
  ),

  arrow: (
    <>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </>
  ),
  back: <path d="m14 6-6 6 6 6" />,
  check: <path d="m5 12 4 4L19 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  leaf: (
    <>
      <path d="M19 4C7 2 2 9 6 15s15 2 13-11Z" />
      <path d="M4 21c1-7 5-10 10-12" />
    </>
  ),
  building: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1M10 21v-3h4v3" />
    </>
  ),
  people: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20v-2a6 6 0 0 1 12 0v2m1-14a3 3 0 0 1 0 6m3 8v-2a6 6 0 0 0-2-4" />
    </>
  ),
  store: (
    <>
      <path d="M3 10 5 4h14l2 6M4 11v10h16V11M9 21v-7h6v7M3 10c0 3 3 3 4 0 1 3 4 3 5 0 1 3 4 3 5 0 1 3 4 3 4 0" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  book: (
    <>
      <rect x="5" y="3" width="15" height="18" rx="2" />
      <path d="M5 17h15M9 7h7M9 11h5" />
    </>
  ),
  shield: (
    <>
      <path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z" />
      <path d="m8 12 3 3 5-6" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 8a3 3 0 1 1 4 3c-1 0-1 1-1 3m0 3h.01" />
    </>
  ),
  message: (
    <>
      <path d="M21 11a8 8 0 0 1-8 8H8l-5 3V11a9 9 0 0 1 18 0Z" />
      <path d="M8 10h8M8 14h5" />
    </>
  ),
  download: (
    <>
      <path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" />
    </>
  ),
  copy: (
    <>
      <rect x="8" y="8" width="12" height="13" rx="2" />
      <path d="M15 8V3H3v13h5" />
    </>
  ),
  trash: (
    <>
      <path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7" />
    </>
  ),
  save: (
    <>
      <path d="M20 21H4V3h13l3 3v15ZM8 3v6h8V3M8 21v-8h8v8" />
    </>
  ),
  flag: (
    <>
      <path d="M5 21V3m0 1c4-4 9 4 14 0v10c-5 4-10-4-14 0" />
    </>
  ),
};
export function Icon({ name, size = 20, ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {paths[name] || paths.message}
    </svg>
  );
}
export function Button({ children, icon, variant = 'primary', className = '', ...props }) {
  return (
    <button className={`button ${variant} ${className}`} {...props}>
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  );
}
export function Field({ label, hint, value, onChange, rows = 3, id, ...props }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      <textarea
        id={id}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        {...props}
      />
    </div>
  );
}
export function Modal({ title, children, onClose }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      queueMicrotask(() => {
        if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="modal-header">
        <h2 id={titleId}>{title}</h2>
        <button className="icon-button" aria-label="閉じる" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function SectionTitle({ number, title, optional }) {
  return (
    <div className="section-title">
      <span className="section-number">{number}</span>
      <h2>{title}</h2>
      {optional && <span className="optional">任意</span>}
    </div>
  );
}
