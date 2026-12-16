import Link from '@/components/SiteLink';
import { ArrowRight } from 'lucide-react';
import type { CategoryWithCount } from '@/lib/types';
import { CategoryIcon } from './icons';
import { LinkPending } from './LinkPending';

export function CategoryGrid({ categories }: { categories: CategoryWithCount[] }) {
  return (
    <ul className="cat-grid">
      {categories.map((c) => (
        <li key={c.id}>
          <Link href={`/category/${c.id}`} className="card cat-card">
            <span className="cat-icon" aria-hidden="true">
              <CategoryIcon icon={c.icon} size={20} />
            </span>
            <span className="cat-body">
              <span className="cat-name">{c.name}</span>
              <span className="cat-desc">{c.description}</span>
            </span>
            <span className="cat-count">
              {c.count}
              <ArrowRight size={15} aria-hidden="true" />
            </span>
            <LinkPending />
          </Link>
        </li>
      ))}
    </ul>
  );
}
