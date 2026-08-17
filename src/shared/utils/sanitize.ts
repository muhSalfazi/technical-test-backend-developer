/**
 * Utility functions for HTML sanitization and text normalization.
 */

export function sanitizeHtml(input: string): string {
  if (!input) return '';

  let text = input;

  // 1. Remove dangerous script tags and everything inside them
  text = text.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');

  // 2. Remove style tags and their contents
  text = text.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');

  // 3. Remove all remaining HTML tags
  text = text.replace(/<[^>]+>/g, ' ');

  // 4. Decode common HTML entities
  text = text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&'); // Note: &amp; decoded last to avoid double decoding

  // 5. Normalize whitespace (collapse multiple spaces, tabs, newlines into single spaces)
  text = text.replace(/\s+/g, ' ').trim();

  return text;
}
