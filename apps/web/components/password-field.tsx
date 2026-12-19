"use client";

import { useId, useState } from "react";
import { control } from "./ui";

export const MIN_PASSWORD = 8;

export function PasswordField({ label = "Password", isNew }: { label?: string; isNew: boolean }) {
  const [shown, setShown] = useState(false);
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-espresso">{label}</label>
      <div className="relative">
        <input id={id} name="password" type={shown ? "text" : "password"} required
          minLength={isNew ? MIN_PASSWORD : undefined} autoComplete={isNew ? "new-password" : "current-password"}
          aria-describedby={isNew ? `${id}-hint` : undefined} className={`${control} pr-18`} />
        <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 px-4 text-sm font-medium text-mocha">
          {shown ? "Hide" : "Show"}
        </button>
      </div>
      {isNew && <p id={`${id}-hint`} className="text-sm text-mocha">At least {MIN_PASSWORD} characters.</p>}
    </div>
  );
}
