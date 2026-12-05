export const NICKNAME_MAX = 30;
export const MIN_AGE = 8;
export const MAX_AGE = 99;
export const DEFAULT_AGE = 25;

/** Returns what is wrong with a nickname, or null if it can be saved. */
export function nicknameError(nickname: string): string | null {
  // Count characters the way the database does, so an emoji counts once.
  const length = [...nickname.trim()].length;
  if (length === 0) return 'Enter a nickname to continue.';
  if (length > NICKNAME_MAX) return `Keep it to ${NICKNAME_MAX} characters or fewer.`;
  return null;
}
