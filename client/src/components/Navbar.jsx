import { useState } from 'react';
import Logo from './Logo.jsx';
import { NAV_LINKS } from '../data/homeContent.js';

// Minimal, warm-ivory sticky navigation bar with centered links and right-side Get Started button.
// Keeps the existing onAnalyseClick prop wired to the live Request Input workflow.
export default function Navbar({ onAnalyseClick }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  function handleGetStarted() {
    setMobileMenuOpen(false);
    onAnalyseClick();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-plum-950/[0.07] bg-ivory-50/90 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-4 px-5 sm:px-6 lg:px-8">
        {/* Left: Brand mark */}
        <div className="shrink-0">
          <Logo variant="dark" />
        </div>

        {/* Center: Clean nav links */}
        <nav
          className="hidden items-center gap-9 md:flex"
          aria-label="Primary navigation"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-plum-900/75 transition-colors duration-200 hover:text-plum-600"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Right: Get Started button */}
        <div className="hidden shrink-0 md:block">
          <button
            type="button"
            onClick={handleGetStarted}
            className="group inline-flex items-center gap-2 rounded-full bg-plum-950 px-5 py-2.5 text-sm font-semibold text-ivory-50 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-plum-600 hover:shadow-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-plum-600 focus-visible:ring-offset-2 focus-visible:ring-offset-ivory-50"
          >
            <span>Get Started</span>
            <svg
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6l6 6-6 6" />
            </svg>
          </button>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-plum-950/10 bg-white text-plum-950 transition-colors hover:bg-lavender-50 md:hidden"
          aria-expanded={mobileMenuOpen}
          aria-label="Toggle navigation menu"
        >
          {mobileMenuOpen ? (
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          )}
        </button>
      </div>

      {/* Mobile menu dropdown */}
      {mobileMenuOpen && (
        <div className="border-t border-plum-950/10 bg-ivory-50 px-5 pb-6 pt-3 shadow-soft md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-plum-900 transition-colors hover:bg-lavender-100 hover:text-plum-700"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={handleGetStarted}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-plum-950 px-5 py-3 text-sm font-semibold text-ivory-50 transition-colors hover:bg-plum-600"
            >
              <span>Get Started</span>
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6l6 6-6 6" />
              </svg>
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
