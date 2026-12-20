"use client";

import { useEffect, useState } from "react";
import { Loading } from "@/components/ui";
import { useGoNext } from "@/lib/hooks";

/** Landing point after sign-in: asks the server which step comes next. */
export default function Start() {
  const goNext = useGoNext();
  const [error, setError] = useState<unknown>();
  useEffect(() => {
    goNext().catch(setError);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on arrival
  }, []);
  return <Loading error={error} retry={() => window.location.reload()} />;
}
