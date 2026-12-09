import { describe, expect, it } from 'vitest';
import { parseProductContent } from './product-content';

describe('parseProductContent', () => {
  it('keeps an unstructured description as intro text', () => {
    const content = parseProductContent('A simple ring.\nAdjustable fit.');
    expect(content.structured).toBe(false);
    expect(content.intro).toEqual(['A simple ring.', 'Adjustable fit.']);
    expect(content.sections).toEqual([]);
  });

  it('splits headings, bullets, paragraphs, FAQ and closing notes', () => {
    const content = parseProductContent(
      [
        'Two kinds of fun.',
        '',
        "What's in the box",
        '• 1 × Bubble Gun',
        '- Bubble liquid',
        '',
        'How to use the tablet',
        'Write, then press erase.',
        '',
        'Questions & answers',
        'Q: Are batteries included?',
        'A: No — it takes 2 × AA.',
        'Q: Unanswered?',
        '',
        'Limited-time bundle price.',
      ].join('\n')
    );
    expect(content.structured).toBe(true);
    expect(content.intro).toEqual(['Two kinds of fun.']);
    expect(content.sections).toEqual([
      { title: "What's in the box", bullets: ['1 × Bubble Gun', 'Bubble liquid'], paragraphs: [] },
      { title: 'How to use the tablet', bullets: [], paragraphs: ['Write, then press erase.'] },
    ]);
    expect(content.faqTitle).toBe('Questions & answers');
    expect(content.faqs).toEqual([
      { question: 'Are batteries included?', answer: 'No — it takes 2 × AA.' },
    ]);
    expect(content.notes).toEqual(['Limited-time bundle price.']);
  });

  it('does not treat a sentence as a heading', () => {
    const content = parseProductContent('Great for kids.\n• Light');
    expect(content.sections).toEqual([]);
    expect(content.intro).toEqual(['Great for kids.', 'Light']);
  });

  it('tolerates empty input', () => {
    expect(parseProductContent('').structured).toBe(false);
  });
});
