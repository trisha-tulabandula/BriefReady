import Logo from './Logo.jsx';
import { NAV_LINKS } from '../data/homeContent.js';

// Deep violet editorial footer matching the redesigned BriefReady brand identity.
export default function Footer() {
  return (
    <footer className="bg-plum-950 text-lavender-200/80">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Logo variant="light" />
            <p className="mt-4 text-sm leading-relaxed text-lavender-200/70">
              Evidence-backed project requirement clarification for freelancers and small
              delivery teams. No invented requirements, no silent assumptions.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap gap-x-8 gap-y-3 text-sm"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="font-medium text-lavender-100/80 transition-colors hover:text-white"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 text-xs text-lavender-200/55 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {new Date().getFullYear()} BriefReady.</p>
          <p>Server-side API protection · Deterministic quote verification · MVP with no database or auth.</p>
        </div>
      </div>
    </footer>
  );
}
