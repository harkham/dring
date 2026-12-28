/** The face of app/icon.svg without its background: a handset that smiles and winks. */
export default function Logo() {
  return (
    <svg className="logo" viewBox="5 8 54 46" fill="currentColor" aria-hidden="true">
      <g transform="rotate(-7 32 34)">
        <ellipse cx="24.5" cy="16" rx="3.9" ry="5" />
        <path
          d="M35.5 17.300q5-5.6 10 0"
          fill="none"
          stroke="currentColor"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <path
          d="M16 34.500C17.5 53 46.5 53 48 34.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="8.4"
        />
        <rect x="8" y="26.25" width="15" height="12.5" rx="4.6" transform="rotate(-17 15.5 32.5)" />
        <rect x="41" y="26.25" width="15" height="12.5" rx="4.6" transform="rotate(17 48.5 32.5)" />
      </g>
    </svg>
  );
}
