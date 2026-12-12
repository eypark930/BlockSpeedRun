/** Usernames are shown on leaderboards and must be unique, ignoring case. */
export const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{3,32}$/;
export const USERNAME_HINT = "3 to 32 letters, numbers, underscores or hyphens.";

export function usernameError(value: string): string | null {
  if (!USERNAME_PATTERN.test(value)) return `Usernames are ${USERNAME_HINT.toLowerCase()}`;
  return null;
}
