import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Companion } from "./companion";
import { DidYouKnow } from "./did-you-know";
import { Guard, type Pose } from "./guard";
import { SignOutLink } from "./sign-out-link";
import { StepLine, STOPS } from "./step-line";

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

const base =
  "inline-flex min-h-12 w-full items-center sm:w-auto sm:self-start justify-center gap-2 rounded-lg px-6 text-base font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50";
const variants = {
  primary: "sm:min-w-44 bg-signal text-white hover:bg-[#a5151e]",
  outline: "sm:min-w-44 border border-espresso/30 text-espresso hover:bg-mist/50",
  quiet: "text-mocha underline-offset-4 hover:underline sm:px-0",
  /** On a dark background. */
  light: "sm:min-w-44 bg-white text-espresso hover:bg-mist",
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

export const Wordmark = () => (
  <Link href="/" className="inline-flex items-center gap-2 font-display text-xl font-extrabold tracking-tight text-espresso lg:text-2xl">
    <Guard className="w-10 lg:w-12" /> Brewmance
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
export const BackButton = ({ to }: { to: string | (() => void) }) =>
  typeof to === "string" ? <Link href={to} className={backStyle}><BackLabel /></Link> : <button type="button" onClick={to} className={backStyle}><BackLabel /></button>;

/** Buttons that belong together: stacked on phones, side by side on computers. */
export const Actions = ({ children }: { children: ReactNode }) => (
  <div className="mt-auto flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap lg:mt-0">{children}</div>
);

type ScreenProps = {
  title: string;
  intro?: ReactNode;
  /** The sign-up stop this screen belongs to. */
  step?: string;
  /** What the Guard is doing. */
  art?: Pose;
  /** Something for him to say. */
  says?: string;
  back?: string | (() => void) | null;
  /** Shows a random coffee fact, for sign-up and sign-in screens. */
  fact?: boolean;
  /** Leaves the Guard off the stub, for screens where he's busy somewhere else. */
  alone?: boolean;
  /** `panel`: a ticket, with the Guard and title on its stub. `wide`: the whole width, for screens with their own cards. `big`: a ticket with a large Guard, for screens with little to show. */
  layout?: "panel" | "wide" | "big";
  children?: ReactNode;
};

const TONES = ["bg-peach", "bg-blush", "bg-mint"];

/** Every screen inside the app is a train ticket like the landing page's. On computers its stub is on the left, on phones on top. */
export function Screen({ title, intro, step, art, says, back, fact, alone, layout = art && !step ? "big" : "panel", children }: ScreenProps) {
  const wide = layout === "wide";
  const heading = (
    <div>
      <h1 className={cx("text-3xl leading-tight font-extrabold tracking-tight text-balance text-espresso sm:text-4xl", title.length > 60 ? "lg:text-[2.5rem] lg:leading-[1.1]" : "lg:text-5xl lg:leading-[1.05]")}>{title}</h1>
      {intro && <p className="mt-2 text-mocha lg:mt-4 lg:text-lg">{intro}</p>}
    </div>
  );
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-7xl flex-col px-5 pb-8 lg:px-10 lg:pb-12">
      <header className="flex min-h-[4.5rem] items-center justify-between py-3">
        <Wordmark />
        <div className="flex items-center gap-2 sm:gap-5">
          <SignOutLink />
          {back && <BackButton to={back} />}
        </div>
      </header>
      {step && <StepLine step={step} />}
      {wide ? (
        <div className="flex flex-1 flex-col gap-6 pt-4 lg:gap-10">
          <div className="flex items-center gap-4 lg:gap-8">
            <Companion pose={art ?? "hot"} says={says} size="row" />
            {heading}
          </div>
          <div className="flex flex-1 flex-col gap-5">{children}</div>
        </div>
      ) : (
        <div className={cx("pass pass-side pass-in mt-4 flex flex-1 flex-col lg:grid lg:flex-none", layout === "big" ? "lg:my-auto lg:grid-cols-2" : "lg:mt-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]")}>
          <div className={cx("pass-stub p-5 lg:p-10", TONES[Math.max(0, STOPS.indexOf(step ?? "")) % TONES.length])}>
            {layout === "big" ? (
              <div className="grid h-full place-items-center"><Guard pose={art} className={art === "hot" || !art ? "w-40 lg:w-72" : "w-60 lg:w-[26rem]"} /></div>
            ) : (
              <div className={cx("flex gap-4 lg:sticky lg:top-8 lg:flex-col lg:items-start lg:gap-6", art ? "flex-col" : "items-center")}>
                {!alone && <Companion pose={art ?? "hot"} says={says} size={art ? "big" : "beside"} />}
                {heading}
                {fact && <DidYouKnow screen={title} className="max-lg:hidden" />}
              </div>
            )}
          </div>
          <div className={cx("flex flex-1 flex-col gap-5 p-5 lg:gap-6 lg:p-10", layout === "big" && "lg:justify-center lg:py-20")}>
            {layout === "big" && heading}
            {children}
          </div>
        </div>
      )}
      {fact && !wide && <DidYouKnow screen={title} className="mx-auto mt-6 lg:hidden" />}
    </main>
  );
}

export function Loading({ error, retry }: { error?: unknown; retry?: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center gap-4 px-5 text-mocha">
      {error ? (
        <>
          <Guard pose="sorry" className="w-64" />
          <Alert>{error instanceof Error ? error.message : "Something went wrong."}</Alert>
          {retry && <Button variant="outline" className="sm:self-center" onClick={() => retry()}>Try again</Button>}
        </>
      ) : (
        <>
          <Guard pose="brewing" className="w-64 lg:w-80" />
          <p role="status">Brewing…</p>
        </>
      )}
    </main>
  );
}
