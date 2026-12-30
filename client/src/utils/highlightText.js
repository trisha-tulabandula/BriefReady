// Safely splits source text into plain and highlighted segments without using dangerouslySetInnerHTML.
// Uses exact case-sensitive matching by default so quote drift matches backend validation rules.

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function splitTextByHighlight(
  sourceText,
  phrase,
  { caseSensitive = true } = {}
) {
  if (!sourceText || !phrase || !phrase.trim()) {
    return {
      segments: [{ text: sourceText || '', isMatch: false }],
      matchCount: 0,
      exactMatch: false,
      caseInsensitiveOnly: false,
    };
  }

  const trimmedPhrase = phrase.trim();
  const flags = caseSensitive ? 'g' : 'gi';
  const regex = new RegExp(`(${escapeRegExp(trimmedPhrase)})`, flags);
  const parts = sourceText.split(regex);

  let matchCount = 0;
  const segments = parts
    .filter((part) => part.length > 0)
    .map((part) => {
      const isMatch = caseSensitive
        ? part === trimmedPhrase
        : part.toLowerCase() === trimmedPhrase.toLowerCase();
      if (isMatch) matchCount += 1;
      return { text: part, isMatch };
    });

  const caseInsensitiveOnly =
    caseSensitive &&
    matchCount === 0 &&
    sourceText.toLowerCase().includes(trimmedPhrase.toLowerCase());

  return {
    segments,
    matchCount,
    exactMatch: caseSensitive && matchCount > 0,
    caseInsensitiveOnly,
  };
}
