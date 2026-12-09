import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "./api";

/** Loads data on mount (and when deps change). Optional polling keeps it fresh. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[], pollMs = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const reload = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      setData(await fnRef.current());
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    reload().then(() => undefined);
    if (!pollMs) return () => { cancelled = true; void cancelled; };
    const id = setInterval(() => { if (document.visibilityState === "visible") void reload(true); }, pollMs);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, error, loading, reload, setData };
}
