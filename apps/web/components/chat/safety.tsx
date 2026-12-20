"use client";

import { useState } from "react";
import { Actions, Alert, Button, control } from "@/components/ui";
import { api, message } from "@/lib/fetcher";

const UNMATCH = [["no_spark", "No spark"], ["met_someone", "Met someone"], ["not_ready", "Not ready to date"], ["uncomfortable", "Felt uncomfortable"], ["other", "Something else"]] as const;
const REPORT = [["rude", "Rude or mean"], ["inappropriate", "Inappropriate messages"], ["fake", "Fake profile"], ["spam", "Spam or selling"], ["unsafe", "I feel unsafe"], ["other", "Something else"]] as const;

type Mode = "unmatch" | "block" | "report";

function Chips({ options, value, onChange, label }: { options: readonly (readonly [string, string])[]; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([id, text]) => (
        <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)}
          className={`min-h-11 rounded-full border-2 px-4 text-sm font-bold ${value === id ? "border-espresso bg-espresso text-white" : "border-mist text-espresso hover:border-steel"}`}>{text}</button>
      ))}
    </div>
  );
}

/** Unmatch, block and report, always one tap away in the chat. */
export function Safety({ name, open, onDone }: { name: string; open: boolean; onDone: (what: Mode) => void }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [reason, setReason] = useState("");
  const [text, setText] = useState("");
  const [alsoReport, setAlsoReport] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const pick = (m: Mode | null) => { setMode(m); setReason(""); setText(""); setAlsoReport(false); setError(""); };
  const go = async () => {
    setBusy(true);
    setError("");
    try {
      if (mode === "unmatch") await api("/api/chat/unmatch", { body: { reason_code: reason || undefined, reason: text || undefined } });
      if (mode === "block") await api("/api/chat/block", { body: alsoReport && reason ? { report: { reason_code: reason, details: text || undefined } } : {} });
      if (mode === "report") await api("/api/chat/report", { body: { reason_code: reason, details: text || undefined } });
      if (mode === "report") setSent(true);
      onDone(mode!);
      pick(null);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };

  if (!mode)
    return (
      <div className="space-y-2">
        <p className="text-xs font-bold tracking-widest text-mocha uppercase">Safety</p>
        {sent && <p className="text-sm text-green">Thanks. Team Cupid 2.0 will look at your report.</p>}
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          {open && <button type="button" onClick={() => pick("unmatch")} className="min-h-11 font-bold text-espresso underline-offset-4 hover:underline">Unmatch</button>}
          <button type="button" onClick={() => pick("block")} className="min-h-11 font-bold text-signal underline-offset-4 hover:underline">Block</button>
          <button type="button" onClick={() => pick("report")} className="min-h-11 font-bold text-signal underline-offset-4 hover:underline">Report</button>
        </div>
      </div>
    );

  const needsReason = mode === "report" || (mode === "block" && alsoReport);
  return (
    <div className="board-in space-y-3 rounded-2xl border-2 border-espresso/15 bg-foam p-4">
      {mode === "unmatch" && (
        <>
          <h3 className="text-lg font-extrabold text-espresso">Unmatch {name}?</h3>
          <p className="text-sm text-mocha">The chat closes for both of you and nobody can reply. Any café date is cancelled. You get a short break before your next match.</p>
          <Chips label="Why are you leaving? (optional)" options={UNMATCH} value={reason} onChange={setReason} />
        </>
      )}
      {mode === "block" && (
        <>
          <h3 className="text-lg font-extrabold text-espresso">Block {name}?</h3>
          <p className="text-sm text-mocha">{open ? "This ends the match and closes the chat. " : ""}You&apos;ll never be matched again. {name} only sees that the chat closed.</p>
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-espresso">
            <input type="checkbox" checked={alsoReport} onChange={(e) => setAlsoReport(e.target.checked)} className="size-5 accent-[var(--color-signal)]" />
            Also report them to Team Cupid 2.0
          </label>
          {alsoReport && <Chips label="What happened?" options={REPORT} value={reason} onChange={setReason} />}
        </>
      )}
      {mode === "report" && (
        <>
          <h3 className="text-lg font-extrabold text-espresso">Report {name}</h3>
          <p className="text-sm text-mocha">Tell Team Cupid 2.0 what happened. {name} isn&apos;t told. The chat stays open unless you block them too.</p>
          <Chips label="What happened?" options={REPORT} value={reason} onChange={setReason} />
        </>
      )}
      {(mode === "unmatch" || needsReason) && (
        <label className="block">
          <span className="text-sm font-medium text-espresso">Anything else? (optional)</span>
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={mode === "unmatch" ? 500 : 1000} rows={2} className={`${control} mt-1.5 py-2`} />
        </label>
      )}
      {error && <Alert>{error}</Alert>}
      <Actions>
        <Button disabled={busy || (needsReason && !reason)} onClick={go}>
          {busy ? "One moment…" : mode === "unmatch" ? "Unmatch" : mode === "block" ? (alsoReport ? "Block and report" : "Block") : "Send report"}
        </Button>
        <Button variant="quiet" disabled={busy} onClick={() => pick(null)}>Go back</Button>
      </Actions>
    </div>
  );
}
