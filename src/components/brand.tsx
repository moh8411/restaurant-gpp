export function Brand() {
  return (
    <>
      <svg className="brand-mark" aria-hidden="true" viewBox="0 0 40 40" fill="none">
        <rect width="40" height="40" rx="12" fill="#ffca70" />
        <path d="M7 26h26M9 22a11 11 0 0 1 22 0H9Zm11-11V8M11 30h18" stroke="#11283e" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M18 8h4" stroke="#086c62" strokeWidth="3.1" strokeLinecap="round" />
      </svg>
      <span className="brand-wordmark" translate="no">GPP Restaurant</span>
    </>
  );
}
