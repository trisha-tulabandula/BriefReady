// Distinctive BriefReady brand mark: two layered brief sheets forming a crisp corner notch,
// paired with a subtle gold verification mark and editorial wordmark.
// Preserves the existing { variant, onClick } API used across Navbar, Footer, and AppHeader.
export default function Logo({ variant = 'dark', onClick }) {
  const isLight = variant === 'light';

  function handleClick(event) {
    if (onClick) {
      event.preventDefault();
      onClick();
    }
  }

  return (
    <a
      href="#"
      onClick={handleClick}
      className="group inline-flex items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-plum-600"
      aria-label="BriefReady home"
    >
      <span
        className={`relative flex h-9 w-9 items-center justify-center rounded-[10px] transition-transform duration-200 group-hover:-translate-y-0.5 ${
          isLight
            ? 'bg-lavender-100/15 text-lavender-100 ring-1 ring-white/20'
            : 'bg-plum-950 text-ivory-50 shadow-sm shadow-plum-950/20'
        }`}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Back layered page */}
          <rect
            x="4"
            y="5.5"
            width="11"
            height="14"
            rx="2"
            fill={isLight ? 'rgba(221, 209, 243, 0.25)' : '#6438BA'}
            transform="rotate(-8 4 5.5)"
          />
          {/* Front crisp brief sheet */}
          <path
            d="M8.5 4.25H15.2L19 8.05V18C19 18.9665 18.2165 19.75 17.25 19.75H8.5C7.5335 19.75 6.75 18.9665 6.75 18V6C6.75 5.0335 7.5335 4.25 8.5 4.25Z"
            fill={isLight ? '#FAF8F4' : '#FAF8F4'}
          />
          {/* Subtle lines */}
          <path
            d="M9.75 10H15.75M9.75 13H14"
            stroke={isLight ? '#2A1A4D' : '#2A1A4D'}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeOpacity="0.45"
          />
          {/* Corner fold */}
          <path
            d="M15 4.25V7.5C15 7.91421 15.3358 8.25 15.75 8.25H19"
            stroke={isLight ? '#2A1A4D' : '#2A1A4D'}
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeOpacity="0.35"
          />
          {/* Gold verification dot */}
          <circle cx="15.3" cy="15.6" r="2.2" fill="#C99A46" />
        </svg>
      </span>

      <span
        className={`font-display text-[1.22rem] font-semibold tracking-tight ${
          isLight ? 'text-ivory-50' : 'text-plum-950'
        }`}
      >
        Brief<span className={isLight ? 'text-lavender-300' : 'text-plum-600'}>Ready</span>
      </span>
    </a>
  );
}
