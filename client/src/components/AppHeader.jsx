import Logo from './Logo.jsx';

// Editorial header for internal application pages using the Soft Lavender + Purple palette.
export default function AppHeader({ onGoHome, onNewRequest, showNewRequest = false }) {
  return (
    <header className="sticky top-0 z-40 border-b border-ws-border bg-ws-bg/95 backdrop-blur-md">
      <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-4 px-5 sm:px-6 lg:px-8">
        <Logo variant="dark" onClick={onGoHome} />

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onGoHome}
            className="rounded-full px-3.5 py-2 text-sm font-medium text-ws-ink/80 transition-colors hover:bg-ws-section hover:text-plum-900"
          >
            Home
          </button>

          {showNewRequest && (
            <button
              type="button"
              onClick={onNewRequest}
              className="rounded-full bg-plum-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-plum-700"
            >
              New Request
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
