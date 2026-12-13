export interface SmishnoCombinationSegment {
  text: string;
  isAnswer: boolean;
}

export type SmishnoCombinationView =
  | { layout: 'inline'; segments: SmishnoCombinationSegment[] }
  | { layout: 'qa'; question: string; answer: string };

function capitalizeFirst(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function stripSingleTrailingPeriod(text: string): string {
  if (text.endsWith('.') && !text.endsWith('...')) {
    return text.slice(0, -1);
  }
  return text;
}

function formatBlankReplacement(
  whiteText: string,
  prevText: string,
  nextText: string,
): string {
  let result = whiteText;
  const trimmedPrev = prevText.trimEnd();
  if (trimmedPrev.length === 0 || /[.!?]$/.test(trimmedPrev)) {
    result = capitalizeFirst(result);
  }
  if (nextText.trimStart().length > 0) {
    result = stripSingleTrailingPeriod(result);
  }
  return result;
}

function buildInlineBlankSegments(cleanBlack: string, cleanWhite: string): SmishnoCombinationSegment[] {
  const parts = cleanBlack.split(/(_{2,})/g);
  const segments: SmishnoCombinationSegment[] = [];
  let accumulatedPrev = '';

  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i] ?? '';
    if (!part) continue;

    if (/^_{2,}$/.test(part)) {
      const nextText = parts.slice(i + 1).join('');
      const formatted = formatBlankReplacement(cleanWhite, accumulatedPrev, nextText);
      if (formatted) {
        segments.push({ text: formatted, isAnswer: true });
      }
      accumulatedPrev += formatted;
      continue;
    }

    segments.push({ text: part, isAnswer: false });
    accumulatedPrev += part;
  }

  return segments;
}

export function formatSmishnoCombination(
  blackText: string,
  whiteText: string,
): SmishnoCombinationView {
  const cleanBlack = blackText.trim();
  const cleanWhite = whiteText.trim();

  if (/_{2,}/.test(cleanBlack)) {
    return {
      layout: 'inline',
      segments: buildInlineBlankSegments(cleanBlack, cleanWhite),
    };
  }

  if (/[.!?]$/.test(cleanBlack)) {
    return {
      layout: 'qa',
      question: cleanBlack,
      answer: capitalizeFirst(cleanWhite),
    };
  }

  return {
    layout: 'inline',
    segments: [
      { text: `${cleanBlack} `, isAnswer: false },
      { text: cleanWhite, isAnswer: true },
    ],
  };
}
