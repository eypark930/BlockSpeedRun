/**
 * Where a player's name links to: their profile when the run belongs to an account, otherwise
 * the page for that name (runs imported or submitted without an account only carry a name).
 */
export function playerHref(userId: string | null | undefined, playerName: string) {
  return userId ? `/profile/${userId}` : `/players/${encodeURIComponent(playerName)}`;
}
