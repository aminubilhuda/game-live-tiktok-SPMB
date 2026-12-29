/** Use the moderated display name. Keep repeated names in the order shown. */
export function callName(display: string): string {
  const words =
    display.normalize("NFKC").match(/[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu) ??
    [];
  const name = words.find(
    (word) =>
      word.length > 1 &&
      !/^(kak|kakak|mas|mbak|bang|dek|adik|pak|bu|bapak|ibu)$/iu.test(word),
  );
  return name || words[0] || display.match(/\d{1,4}/)?.[0] || "Kak";
}

export function spokenNames(names: string[]): string {
  const calls = names.map(callName);
  if (calls.length < 2) return calls.join("");
  return calls.slice(0, -1).join(", ") + " dan " + calls.at(-1);
}
