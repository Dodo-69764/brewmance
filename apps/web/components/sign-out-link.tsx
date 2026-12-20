"use client";

import { useSession, useSignOut } from "@/lib/hooks";

/** In the header of every screen, so nobody gets stuck in an account they didn't mean to use. */
export function SignOutLink() {
  const session = useSession();
  const signOut = useSignOut();
  if (!session) return null;
  return (
    <button type="button" onClick={signOut} className="inline-flex min-h-11 items-center px-1 font-medium text-mocha underline-offset-4 hover:underline">
      {session.judge ? "Leave judge pass" : "Sign out"}
    </button>
  );
}
