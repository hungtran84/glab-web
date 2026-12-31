export interface InlineSegment {
  type: "text" | "code" | "bold";
  value: string;
}

export function parseInlineMarkdown(text: string): InlineSegment[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  const segments: InlineSegment[] = [];
  for (const part of tokens) {
    if (!part) continue;
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      segments.push({ type: "code", value: part.slice(1, -1) });
    } else if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      segments.push({ type: "bold", value: part.slice(2, -2) });
    } else {
      segments.push({ type: "text", value: part });
    }
  }
  return segments;
}

export function isInsufficientCoins(creditsEnabled: boolean, balance: number | null, cost: number | undefined): boolean {
  return creditsEnabled && balance !== null && typeof cost === "number" && cost > 0 && balance < cost;
}
