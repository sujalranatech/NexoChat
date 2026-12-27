export default function Logo({ className = "size-7" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="nexochat-logo-bg"
          x1="8"
          y1="6"
          x2="56"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#198cff" />
          <stop offset="100%" stopColor="#0066cc" />
        </linearGradient>
      </defs>
      <rect
        x="4"
        y="4"
        width="56"
        height="56"
        rx="16"
        fill="url(#nexochat-logo-bg)"
      />
      <path
        d="M19 23.5C19 19.91 21.91 17 25.5 17H38.5C42.09 17 45 19.91 45 23.5V33.5C45 37.09 42.09 40 38.5 40H29L21.5 46V40H25.5C21.91 40 19 37.09 19 33.5V23.5Z"
        fill="#ffffff"
        fillOpacity="0.96"
      />
      <path
        d="M26.5 33V24L37.5 33V24"
        stroke="#0066cc"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
