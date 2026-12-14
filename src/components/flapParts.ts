/** Assign places from the right so inserting a leading digit or thousands
 * separator doesn't turn the decimal point into a number. Only digits move. */
export function flapParts(value: string) {
  const parts: { key: string; text: string; digit: boolean }[] = [];
  let place = 0;
  for (const token of (value.match(/[0-9]|[^0-9]+/gu) ?? []).reverse()) {
    const digit = /^[0-9]$/.test(token);
    parts.push({ key: digit ? 'd' + place++ : 's' + place, text: token, digit });
  }
  return parts.reverse();
}
