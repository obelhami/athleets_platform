import { Link } from 'react-router-dom';

export function AuthShell({
  eyebrow = '1337 Sports Platform',
  heading,
  subheading,
  highlights = [],
  footerNote = '1337 School · Football Operations',
  children,
}) {
  return (
    <div className="min-h-screen bg-[#F7F9FB] text-[#213448]">
      <div className="grid min-h-screen lg:grid-cols-12">
        <aside className="relative flex flex-col justify-between overflow-hidden bg-[#213448] px-6 py-7 text-[#EAE0CF] sm:px-10 lg:col-span-5 lg:px-12 lg:py-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#547792]/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-[#94B4C1]/15 blur-3xl"
          />

          <div className="relative flex items-center justify-between gap-4">
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 text-base font-bold tracking-tight text-white transition-opacity hover:opacity-90"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EAE0CF] text-xs font-extrabold text-[#213448]">
                A
              </span>
              <span>Athleets</span>
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94B4C1] transition-colors hover:text-[#EAE0CF]"
            >
              <span>Home</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>

          <div className="relative my-8 space-y-4 lg:my-0">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#94B4C1]/25 bg-white/5 px-3 py-1 text-[11px] font-medium text-[#EAE0CF]/90">
              <span className="h-1.5 w-1.5 rounded-full bg-[#94B4C1]" />
              {eyebrow}
            </span>
            <h1 className="max-w-sm text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {heading}
            </h1>
            {subheading && (
              <p className="max-w-sm text-sm leading-relaxed text-[#94B4C1]">
                {subheading}
              </p>
            )}

            {highlights.length > 0 && (
              <ul className="hidden space-y-2.5 pt-2 text-xs text-[#EAE0CF]/80 lg:block">
                {highlights.map((item) => (
                  <li key={item} className="flex items-center gap-2.5">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#94B4C1]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="relative hidden text-xs text-[#94B4C1]/75 lg:block">
            {footerNote}
          </p>
        </aside>

        <main className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8 lg:col-span-7 lg:px-12">
          <div className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
