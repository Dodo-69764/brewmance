import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

const base =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-base font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";
const variants = {
  primary: "bg-rose text-white hover:bg-[#a2344c]",
  outline: "border border-espresso/30 text-espresso hover:bg-oat/50",
  quiet: "text-mocha underline-offset-4 hover:underline",
};
type Variant = keyof typeof variants;

export const Button = ({ variant = "primary", className, ...p }: ComponentProps<"button"> & { variant?: Variant }) => (
  <button type="button" className={cx(base, variants[variant], className)} {...p} />
);
export const LinkButton = ({ variant = "primary", className, ...p }: ComponentProps<typeof Link> & { variant?: Variant }) => (
  <Link className={cx(base, variants[variant], className)} {...p} />
);

export const control =
  "min-h-12 w-full rounded-xl border border-latte bg-foam px-4 text-base text-ink placeholder:text-mocha/70";

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-espresso">{label}</span>
      {children}
      {hint && <span className="block text-sm text-mocha">{hint}</span>}
      {error && <span className="block text-sm text-rose">{error}</span>}
    </label>
  );
}

export function Alert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-xl border border-rose/30 bg-blush px-4 py-3 text-sm text-ink">
      {children}
    </p>
  );
}

export const Wordmark = () => (
  <Link href="/" className="font-display text-xl font-semibold text-espresso">
    <span aria-hidden>☕</span> Brewmance
  </Link>
);

export function Screen({ title, intro, step, children }: { title: string; intro?: ReactNode; step?: number; children?: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-6">
      <header className="flex items-center justify-between">
        <Wordmark />
        {step && <span className="text-sm text-mocha">Step {step} of 4</span>}
      </header>
      {step && (
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-oat" aria-hidden>
          <div className="h-full rounded-full bg-rose" style={{ width: `${step * 25}%` }} />
        </div>
      )}
      <h1 className="mt-8 font-display text-3xl font-semibold text-balance text-espresso">{title}</h1>
      {intro && <p className="mt-2 text-mocha">{intro}</p>}
      <div className="mt-6 flex flex-1 flex-col gap-5">{children}</div>
    </main>
  );
}

export function Loading({ error, retry }: { error?: unknown; retry?: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-5 text-mocha">
      {error ? (
        <>
          <Alert>{error instanceof Error ? error.message : "Something went wrong."}</Alert>
          {retry && <Button variant="outline" onClick={() => retry()}>Try again</Button>}
        </>
      ) : (
        <p role="status">Brewing…</p>
      )}
    </main>
  );
}
