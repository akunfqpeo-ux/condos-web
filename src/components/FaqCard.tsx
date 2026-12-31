import type { FaqEntry } from '../data/content';

interface FaqCardProps {
  entry: FaqEntry;
}

export function FaqCard({ entry }: FaqCardProps) {
  return (
    <article className="card edge p-5 transition-colors duration-300 hover:border-line-strong">
      <h3 className="text-[15px] font-bold leading-snug text-text">{entry.question}</h3>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">{entry.answer}</p>
    </article>
  );
}
