import type { CurrentUser, Role } from "./apiTypes";

const rank: Record<Role, number> = { User: 0, Admin: 1, "Super Admin": 2 };

export const roles: readonly Role[] = ["User", "Admin", "Super Admin"];

/** The most privileged role in the list. */
export function highestRole(roles: readonly string[]): Role {
  if (roles.includes("Super Admin")) return "Super Admin";
  if (roles.includes("Admin")) return "Admin";
  return "User";
}

export function isPrivileged(roles: readonly string[]): boolean {
  return highestRole(roles) !== "User";
}

/** True when `role` is at least as privileged as `minimum`. */
export function roleAtLeast(role: Role, minimum: Role): boolean {
  return rank[role] >= rank[minimum];
}
