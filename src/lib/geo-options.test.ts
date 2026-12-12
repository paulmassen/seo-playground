import { describe, expect, it } from 'vitest';
import { CHAT_GPT_LANGUAGES_BY_COUNTRY, LABS_LANGUAGES_BY_COUNTRY, LABS_LOCATIONS, LANGUAGES, labsLocationLabel, resolveLlmLocale } from './geo-options';

describe('labsLocationLabel', () => {
  it('resolves LLM Mentions location codes to country names', () => {
    expect(labsLocationLabel(2124)).toBe('Canada');
    expect(labsLocationLabel('2840')).toBe('United States');
  });

  it('keeps unknown values visible instead of hiding them', () => {
    expect(labsLocationLabel(9999)).toBe('9999');
    expect(labsLocationLabel('custom location')).toBe('custom location');
  });
});

describe('resolveLlmLocale', () => {
  it('keeps the pairs that have ChatGPT data', () => {
    expect(resolveLlmLocale('chat_gpt', 'France', 'French')).toEqual({ location: 'France', language: 'French' });
    expect(resolveLlmLocale('chat_gpt', 'Canada', 'French')).toEqual({ location: 'Canada', language: 'French' });
  });

  it('falls back to a supported pair instead of a request DataForSEO rejects', () => {
    expect(resolveLlmLocale('chat_gpt', 'France', 'English')).toEqual({ location: 'France', language: 'French' });
    expect(resolveLlmLocale('chat_gpt', 'Belgium', 'French')).toEqual({ location: 'United States', language: 'English' });
    expect(resolveLlmLocale('chat_gpt', 'constructor', 'French')).toEqual({ location: 'United States', language: 'English' });
  });

  it('leaves Google AI untouched', () => {
    expect(resolveLlmLocale('google', 'Belgium', 'French')).toEqual({ location: 'Belgium', language: 'French' });
  });

  it('only lists countries and languages the pickers know', () => {
    for (const [country, languages] of Object.entries(CHAT_GPT_LANGUAGES_BY_COUNTRY)) {
      expect(LABS_LOCATIONS.some((item) => item.name === country), country).toBe(true);
      for (const language of languages) {
        expect(LANGUAGES.some((item) => item.value === language), language).toBe(true);
        expect(LABS_LANGUAGES_BY_COUNTRY[country]).toContain(language);
      }
    }
  });
});
