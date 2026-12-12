/**
 * Converts a 0-based index into standard alphabetical group labels:
 * 0 -> "A", 1 -> "B", ..., 25 -> "Z", 26 -> "AA", ...
 */
export function getGroupLetter(index) {
  let n = index;
  let label = '';
  while (n >= 0) {
    label = String.fromCharCode((n % 26) + 65) + label;
    n = Math.floor(n / 26) - 1;
  }
  return label;
}

/**
 * Generates exact sequential group names ("Group A", "Group B", ...) for a
 * requested positive integer groupCount.
 */
export function buildAutoGroupNames(groupCount) {
  const count = Number(groupCount);
  if (!Number.isInteger(count) || count < 1) return [];
  return Array.from({ length: count }, (_, idx) => `Group ${getGroupLetter(idx)}`);
}
