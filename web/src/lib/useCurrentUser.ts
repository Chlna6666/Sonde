import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { api } from "./api";
import type { CurrentUser } from "./apiTypes";

/**
 * The signed-in user. Inside the shell it comes from the outlet context; pages rendered
 * without that context fall back to fetching /auth/me.
 */
export function useCurrentUser(): CurrentUser | null {
  const context = useOutletContext<{ user?: CurrentUser } | null>();
  const [user, setUser] = useState<CurrentUser | null>(context?.user ?? null);

  useEffect(() => {
    if (context?.user) {
      setUser(context.user);
      return;
    }
    let active = true;
    api<CurrentUser>("/api/v1/auth/me")
      .then((data) => {
        if (active && data) setUser(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [context?.user]);

  return user;
}
