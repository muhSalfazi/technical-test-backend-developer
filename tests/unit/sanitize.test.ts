import { describe, it, expect } from 'vitest';
import { sanitizeHtml } from '../../src/shared/utils/sanitize.js';

describe('sanitizeHtml', () => {
  it('strips script tags and script code to prevent XSS', () => {
    const dirty = '<p>Flood in Shah Alam</p><script>alert(1)</script>';
    const cleaned = sanitizeHtml(dirty);
    expect(cleaned).toBe('Flood in Shah Alam');
    expect(cleaned).not.toContain('alert');
    expect(cleaned).not.toContain('<script>');
  });

  it('strips HTML tags while preserving text content', () => {
    const html =
      '<div class="article">Works on the <b>MRT3</b> Circle Line have reached 40%.</div>';
    const cleaned = sanitizeHtml(html);
    expect(cleaned).toBe('Works on the MRT3 Circle Line have reached 40%.');
  });

  it('decodes HTML entities properly', () => {
    const html =
      '<p>The ringgit opened higher&nbsp;against the greenback &quot;balanced&quot;.</p>';
    const cleaned = sanitizeHtml(html);
    expect(cleaned).toBe('The ringgit opened higher against the greenback "balanced".');
  });

  it('handles plain text and emojis without mangling', () => {
    const text = 'Langkawi in July hits different ☀️🇲🇾 😂 #KLtraffic';
    const cleaned = sanitizeHtml(text);
    expect(cleaned).toBe('Langkawi in July hits different ☀️🇲🇾 😂 #KLtraffic');
  });

  it('handles empty or whitespace-only input', () => {
    expect(sanitizeHtml('')).toBe('');
    expect(sanitizeHtml('   ')).toBe('');
  });
});
