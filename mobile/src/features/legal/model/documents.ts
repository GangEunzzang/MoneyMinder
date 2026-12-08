import { type LegalSlug } from '@/shared/lib/legal';

import source from '../content/legal.json';

export type LegalBlock =
  | { type: 'p'; text: string }
  | { type: 'list' | 'steps'; items: string[] }
  | { type: 'table'; head: string[]; rows: string[][] };

export type LegalSection = { heading: string; blocks: LegalBlock[] };

export type LegalDocument = {
  slug: LegalSlug;
  title: string;
  effective: string;
  intro: string;
  sections: LegalSection[];
};

type Operator = { name: string; email: string; app: string; effective: string | null };

export const EFFECTIVE_PENDING = '출시일에 확정';

export function fill(text: string, operator: Operator): string {
  return text.replace(/\{(name|email|app)\}/g, (_, key: 'name' | 'email' | 'app') => operator[key]);
}

function fillBlock(block: LegalBlock, operator: Operator): LegalBlock {
  if (block.type === 'p') return { ...block, text: fill(block.text, operator) };
  if (block.type === 'table') {
    return { ...block, rows: block.rows.map((row) => row.map((cell) => fill(cell, operator))) };
  }

  return { ...block, items: block.items.map((item) => fill(item, operator)) };
}

const operator = source.operator as Operator;

export const LEGAL_DOCUMENTS: LegalDocument[] = source.documents.map((doc) => ({
  slug: doc.slug as LegalSlug,
  title: doc.title,
  effective: operator.effective ?? EFFECTIVE_PENDING,
  intro: fill(doc.intro, operator),
  sections: doc.sections.map((section) => ({
    heading: section.heading,
    blocks: (section.blocks as LegalBlock[]).map((block) => fillBlock(block, operator)),
  })),
}));

export function findLegalDocument(slug: string | undefined): LegalDocument | undefined {
  return LEGAL_DOCUMENTS.find((doc) => doc.slug === slug);
}
