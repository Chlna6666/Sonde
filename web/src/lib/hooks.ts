import { useCallback, useEffect, useRef, useState } from "react";
import { copyToClipboard } from "./clipboard";
import { api, errorMessage } from "./api";
import type { Application, CurrentUser, Environment } from "./apiTypes";
import { useCurrentUser } from "./useCurrentUser";
import { resolveInitialAppId, setUserPreferredAppId } from "./applicationPreferences";

export const ALL_APPLICATIONS = "all";

/** One preference shared by every telemetry page, so choosing an application follows you around the console. */
const SHARED_APP_PREFERENCE = "sonde_preferred_app";

/** Applications the signed-in user can see. Pages share this instead of each fetching the list. */
export function useApplications() {
  const user = useCurrentUser();
  const [applications, setApplications] = useState<Application[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const reload = useCallback(() => {
    api<Application[]>("/api/v1/admin/applications")
      .then((items) => {
        setApplications(items);
        setError("");
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : String(cause)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    reload();
  }, [reload, user?.id]);

  return { user, applications, error, loading, reload };
}

/** Environments of one application; empty until the id resolves. */
export function useEnvironments(applicationId?: string | null) {
  const [environments, setEnvironments] = useState<Environment[]>([]);

  useEffect(() => {
    if (!applicationId) {
      setEnvironments([]);
      return;
    }
    let active = true;
    api<Environment[]>(`/api/v1/admin/applications/${encodeURIComponent(applicationId)}/environments`)
      .then((items) => {
        if (active) setEnvironments(items);
      })
      .catch(() => {
        if (active) setEnvironments([]);
      });
    return () => {
      active = false;
    };
  }, [applicationId]);

  return environments;
}

type ScopeOptions = {
  /** Offer "all applications" as a choice; only meaningful for unscoped admins. */
  allowAll?: boolean;
  /** An id from the URL; used when nothing valid is selected yet. */
  explicitId?: string | null;
};

/**
 * The application a telemetry page is scoped to, with its environments. The choice is shared
 * across pages and remembered per user, and falls back to the user's newest own application.
 */
export function useApplicationScope(options: ScopeOptions = {}) {
  const { allowAll = false, explicitId } = options;
  const { user, applications, error, loading, reload } = useApplications();
  const [applicationId, setApplicationId] = useState("");

  useEffect(() => {
    if (applications.length === 0) return;
    const valid = applications.some((app) => app.id === applicationId) || (allowAll && applicationId === ALL_APPLICATIONS);
    if (valid) return;
    setApplicationId(
      resolveInitialAppId(applications, user, {
        allowAll,
        allValue: ALL_APPLICATIONS,
        pagePrefix: SHARED_APP_PREFERENCE,
        explicitId,
      }),
    );
  }, [applications, user, applicationId, allowAll, explicitId]);

  const environments = useEnvironments(applicationId === ALL_APPLICATIONS ? "" : applicationId);

  const selectApplication = useCallback(
    (id: string) => {
      setApplicationId(id);
      setUserPreferredAppId(user, id, SHARED_APP_PREFERENCE);
    },
    [user],
  );

  return { user, applications, error, loading, reload, applicationId, selectApplication, environments };
}

type RequestState = { loading: boolean; error: string };

/**
 * Latest-wins request runner. While a request is in flight `loading` is true; a response
 * that arrives after a newer request started, or after unmount, is dropped.
 */
export function useRequest() {
  const generation = useRef(0);
  const [state, setState] = useState<RequestState>({ loading: false, error: "" });

  useEffect(
    () => () => {
      generation.current += 1;
    },
    [],
  );

  const run = useCallback(async <T>(request: () => Promise<T>, onDone: (data: T) => void, fallback: string) => {
    const current = ++generation.current;
    setState({ loading: true, error: "" });
    try {
      const data = await request();
      if (current !== generation.current) return;
      onDone(data);
      setState({ loading: false, error: "" });
    } catch (cause) {
      if (current === generation.current) setState({ loading: false, error: errorMessage(cause, fallback) });
    }
  }, []);

  /** Forget a stale error, e.g. when the dialog it belonged to closes. */
  const reset = useCallback(() => {
    generation.current += 1;
    setState({ loading: false, error: "" });
  }, []);

  return { ...state, run, reset };
}

/** Lock page scrolling while a floating layer is open; `scrollbar-gutter: stable` keeps the layout. */
export function useScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [locked]);
}

/** Copy feedback for a single control: `copied` is true for a short moment after a successful copy. */
export function useCopy(resetAfter = 1600) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  const copy = useCallback(
    async (text: string) => {
      const ok = await copyToClipboard(text);
      if (!ok) return false;
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), resetAfter);
      return true;
    },
    [resetAfter],
  );

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return { copied, copy };
}

/** Keep <title> in step with the current page: "<page> · Sonde". */
export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · Sonde` : "Sonde";
  }, [title]);
}

/** `value` after it has stopped changing for `delay` ms, so typing does not fire a request per keystroke. */
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
