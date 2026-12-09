/**
 * Turns a product's plain-text description into landing-page sections.
 *
 * Descriptions are stored as plain text (the admin edits a textarea), so the
 * structure is carried by a light convention instead of markup:
 *
 * ```text
 * Intro paragraph.
 *
 * What's in the box          ← a short line followed by more lines is a heading
 * • 1 × Bubble Gun           ← "•", "-" or "*" starts a bullet
 *
 * Questions & answers
 * Q: Are batteries included? ← "Q:" / "A:" pairs become an FAQ
 * A: No — it takes 2 × AA.
 * ```
 *
 * A description written without headings parses to intro paragraphs only, and
 * the page keeps rendering it as a single paragraph exactly as before.
 */

export interface ContentSection {
  title: string;
  bullets: string[];
  paragraphs: string[];
}

export interface ContentFaq {
  question: string;
  answer: string;
}

export interface ProductContent {
  /** Paragraphs before the first heading. */
  intro: string[];
  sections: ContentSection[];
  /** Heading of the Q&A block (e.g. "Questions & answers"), or null. */
  faqTitle: string | null;
  faqs: ContentFaq[];
  /** Headless paragraphs that follow the sections (e.g. an offer note). */
  notes: string[];
  /** True when the text used headings or Q&A, i.e. it is worth laying out. */
  structured: boolean;
}

const BULLET = /^[•\-*]\s+/;
const QUESTION = /^Q:\s*/i;
const ANSWER = /^A:\s*/i;
const MAX_HEADING_LENGTH = 60;

function isHeading(line: string, hasBody: boolean): boolean {
  return (
    hasBody &&
    line.length <= MAX_HEADING_LENGTH &&
    !BULLET.test(line) &&
    !QUESTION.test(line) &&
    !ANSWER.test(line) &&
    !/[.!?:]$/.test(line)
  );
}

/** Parse a stored description into intro, sections, FAQ and closing notes. */
export function parseProductContent(description: string): ProductContent {
  const blocks = (description ?? '')
    .split(/\r?\n\s*\r?\n/)
    .map((block) =>
      block
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
    )
    .filter((lines) => lines.length > 0);

  const content: ProductContent = {
    intro: [],
    sections: [],
    faqTitle: null,
    faqs: [],
    notes: [],
    structured: false,
  };

  for (const lines of blocks) {
    const [first, ...rest] = lines;
    const heading = isHeading(first, rest.length > 0) ? first : null;
    const body = heading ? rest : lines;

    const faqs: ContentFaq[] = [];
    const bullets: string[] = [];
    const paragraphs: string[] = [];
    for (const line of body) {
      if (QUESTION.test(line)) {
        faqs.push({ question: line.replace(QUESTION, ''), answer: '' });
      } else if (ANSWER.test(line) && faqs.length > 0) {
        const last = faqs[faqs.length - 1];
        last.answer = [last.answer, line.replace(ANSWER, '')].filter(Boolean).join(' ');
      } else if (BULLET.test(line)) {
        bullets.push(line.replace(BULLET, ''));
      } else {
        paragraphs.push(line);
      }
    }

    if (faqs.length > 0) {
      content.faqTitle ??= heading;
      content.faqs.push(...faqs.filter((faq) => faq.question && faq.answer));
      continue;
    }

    if (heading) {
      content.sections.push({ title: heading, bullets, paragraphs });
    } else if (content.sections.length === 0) {
      content.intro.push(...paragraphs, ...bullets);
    } else {
      content.notes.push(...paragraphs, ...bullets);
    }
  }

  content.structured = content.sections.length > 0 || content.faqs.length > 0;
  return content;
}
