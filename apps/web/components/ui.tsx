import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Guard, type Pose } from "./guard";
import { StepLine } from "./step-line";

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

const base =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg px-6 text-base font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50";
const variants = {
  primary: "bg-signal text-white hover:bg-[#a5151e]",
  outline: "border border-espresso/30 text-espresso hover:bg-mist/50",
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
  "min-h-12 w-full rounded-lg border border-steel bg-foam px-4 text-base text-ink placeholder:text-mocha/70";

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-espresso">{label}</span>
      {children}
      {hint && <span className="block text-sm text-mocha">{hint}</span>}
      {error && <span className="block text-sm text-signal">{error}</span>}
    </label>
  );
}

export function Alert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-lg border border-signal/30 bg-signal-soft px-4 py-3 text-sm text-ink">
      {children}
    </p>
  );
}

export const Wordmark = ({ plain }: { plain?: boolean }) => (
  <Link href="/" className="inline-flex items-center gap-2 font-display text-xl font-extrabold tracking-tight text-espresso">
    {!plain && <Guard className="w-10" />} Brewmance
  </Link>
);

const backStyle = "-mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 font-bold text-espresso hover:bg-mist/60";
const BackLabel = () => (
  <>
    <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M16 10H4M9 5l-5 5 5 5" />
    </svg>
    Back
  </>
);
const BackButton = ({ to }: { to: string | (() => void) }) =>
  typeof to === "string" ? <Link href={to} className={backStyle}><BackLabel /></Link> : <button type="button" onClick={to} className={backStyle}><BackLabel /></button>;

/** `art` shows the Guard above the title, for screens with little else on them. */
export function Screen({ title, intro, step, art, back, children }: { title: string; intro?: ReactNode; step?: number; art?: Pose; back?: string | (() => void) | null; children?: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-6">
      <header className="flex items-center justify-between">
        <Wordmark plain={!!step} /* the Guard is already on the line below */ />
        {back && <BackButton to={back} />}
      </header>
      {step && <StepLine step={step} />}
      {art && <Guard pose={art} className={`mx-auto mt-8 ${art === "hot" ? "w-40" : "w-72"}`} />}
      <h1 className="mt-6 font-display text-4xl leading-tight font-extrabold tracking-tight text-balance text-espresso">{title}</h1>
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
          <Guard pose="sorry" className="w-64" />
          <Alert>{error instanceof Error ? error.message : "Something went wrong."}</Alert>
          {retry && <Button variant="outline" onClick={() => retry()}>Try again</Button>}
        </>
      ) : (
        <>
          <Guard pose="brewing" className="w-64" />
          <p role="status">Brewing…</p>
        </>
      )}
    </main>
  );
}
