import Link from 'next/link';
import { ArrowUpRight, Heart } from 'lucide-react';
import { CATEGORY_BY_ID } from '@/lib/categories';
import type { ToolCardData } from '@/lib/data';
import { formatCount, KIND_LABEL } from '@/lib/format';
import type { LinkKind } from '@/lib/types';
import { Badge, OpennessBadge, PricingBadge, SignupBadge } from './Badges';
import { CategoryIcon } from './icons';

const ACTION_VERB: Record<LinkKind, string> = {
  demo: 'Try it',
  app: 'Open',
  website: 'Visit',
  model: 'Get files',
  api: 'API',
  docs: 'Docs',
  repo: 'GitHub',
  download: 'Download',
  pricing: 'Pricing',
};

export function ToolCard({ tool, showCategory = true }: { tool: ToolCardData; showCategory?: boolean }) {
  const cat = CATEGORY_BY_ID[tool.category];
  const isModel = tool.kind === 'model';
  return (
    <article className="card tool-card" data-slug={tool.slug}>
      <div className="tool-card-top">
        <span className="tool-thumb" aria-hidden="true">
          {tool.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- admin uploads are served pre-sized from /media
            <img src={tool.thumbnailUrl} alt="" width={40} height={40} loading="lazy" decoding="async" />
          ) : (
            <CategoryIcon icon={cat?.icon ?? ''} size={18} />
          )}
        </span>
        <div className="tool-card-meta">
          {showCategory && cat ? <span className="eyebrow">{cat.short}</span> : null}
          <span className="eyebrow eyebrow-dim">{tool.modelType ? tool.modelType.split('·')[0].trim() : KIND_LABEL[tool.kind]}</span>
        </div>
        {tool.featured ? (
          <span className="pick" title="Editor’s pick">
            Pick
          </span>
        ) : null}
      </div>

      <h3 className="tool-card-title">
        <Link href={`/tools/${tool.slug}`} className="stretched">
          {tool.name}
        </Link>
      </h3>
      <p className="tool-card-creator">{tool.creator}</p>
      <p className="tool-card-summary">{tool.summary}</p>

      <div className="badges">
        <PricingBadge pricing={tool.pricing} />
        <SignupBadge signup={tool.signup} />
        {isModel && tool.demo ? <Badge tone="accent">Online demo</Badge> : null}
        {tool.api === 'yes' ? <Badge tone="info">API</Badge> : null}
        {isModel && !tool.demo && tool.api !== 'yes' ? <Badge tone="muted">Files only</Badge> : null}
        <OpennessBadge openness={tool.openness} />
      </div>

      <div className="tool-card-foot">
        <a
          className="btn btn-sm btn-quiet raise"
          href={tool.primary.url}
          target="_blank"
          rel="noopener"
          data-out={tool.slug}
          aria-label={`${tool.primary.label} — ${tool.name} (opens in a new tab)`}
        >
          {ACTION_VERB[tool.primary.kind]}
          <ArrowUpRight size={15} aria-hidden="true" />
        </a>
        {typeof tool.likes === 'number' ? (
          <span className="likes" title={`${tool.likes.toLocaleString('en')} likes on Hugging Face`}>
            <Heart size={13} aria-hidden="true" />
            {formatCount(tool.likes)}
          </span>
        ) : null}
      </div>
    </article>
  );
}
