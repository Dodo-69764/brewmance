import Link from "next/link";

export const TermsCheckbox = () => (
  <label className="flex items-start gap-3 text-sm">
    <input name="terms" type="checkbox" required className="mt-0.5 size-5 shrink-0 accent-signal" />
    <span>
      I am 18 or older and agree to the{" "}
      <Link href="/terms" target="_blank" className="font-medium text-signal underline underline-offset-2">Terms</Link> and{" "}
      <Link href="/privacy" target="_blank" className="font-medium text-signal underline underline-offset-2">Privacy Policy</Link>.
    </span>
  </label>
);
