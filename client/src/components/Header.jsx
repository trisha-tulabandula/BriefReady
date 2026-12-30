// Reusable top navigation/branding header.
export default function Header() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-5xl px-4 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Brief<span className="text-indigo-600">Ready</span>
          </h1>
          <p className="text-xs text-slate-500">
            AI-powered project requirement clarification
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
          Stage 1 Setup
        </span>
      </div>
    </header>
  );
}
