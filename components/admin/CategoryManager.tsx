'use client';

import { useState } from 'react';
import { LoaderCircle, Plus, Save, Trash2 } from 'lucide-react';
import { deleteCategoryAction, saveCategoryAction } from '@/app/admin/actions';
import { CATEGORY_ICON_NAMES, CategoryIcon } from '@/components/icons';
import type { Category } from '@/lib/types';
import { slugify } from '@/lib/validate';

interface Row extends Category {
  live: number;
  published: number;
  binned: number;
}

export function CategoryManager({ initial }: { initial: Row[] }) {
  const [rows, setRows] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const nextOrder = Math.max(0, ...rows.map((r) => r.order)) + 1;

  return (
    <>
      <ul className="admin-list">
        {rows
          .slice()
          .sort((a, b) => a.order - b.order)
          .map((r) => (
            <li key={r.id} style={{ display: 'block' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <span className="tool-row-thumb" aria-hidden="true">
                  <CategoryIcon icon={r.icon} size={16} />
                </span>
                <span className="grow">
                  <span className="title">{r.name}</span>
                  <span className="sub">
                    /category/{r.id} · {r.published} published · {r.live - r.published} draft{r.live - r.published === 1 ? '' : 's'}
                  </span>
                  <span className="badges" style={{ marginTop: 6 }}>
                    {!r.visible ? <span className="pill pill-warn">Hidden</span> : r.published === 0 ? <span className="pill">Hidden until it has a published tool</span> : <span className="pill pill-ok">Shown</span>}
                  </span>
                </span>
                <button type="button" className="btn btn-sm" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>
                  {open === r.id ? 'Close' : 'Edit'}
                </button>
              </div>
              {open === r.id ? (
                <CategoryEditor
                  key={r.id}
                  initial={r}
                  isNew={false}
                  canDelete={r.live + r.binned === 0}
                  onSaved={(c) => {
                    setRows((rs) => rs.map((x) => (x.id === c.id ? { ...x, ...c } : x)));
                  }}
                  onDeleted={() => {
                    setRows((rs) => rs.filter((x) => x.id !== r.id));
                    setOpen(null);
                  }}
                />
              ) : null}
            </li>
          ))}
      </ul>

      <div style={{ marginTop: 18 }}>
        {adding ? (
          <div className="form-card">
            <h2>New category</h2>
            <CategoryEditor
              initial={{ id: '', name: '', short: '', description: '', icon: 'Sparkles', order: nextOrder, visible: true, live: 0, published: 0, binned: 0 }}
              isNew
              canDelete={false}
              onSaved={(c) => {
                setRows((rs) => [...rs, { ...c, live: 0, published: 0, binned: 0 }]);
                setAdding(false);
              }}
              onDeleted={() => undefined}
            />
          </div>
        ) : (
          <button type="button" className="btn" onClick={() => setAdding(true)}>
            <Plus size={16} aria-hidden="true" /> Add a category
          </button>
        )}
      </div>
    </>
  );
}

function CategoryEditor({
  initial,
  isNew,
  canDelete,
  onSaved,
  onDeleted,
}: {
  initial: Row;
  isNew: boolean;
  canDelete: boolean;
  onSaved: (c: Category) => void;
  onDeleted: () => void;
}) {
  const [c, setC] = useState<Category>({
    id: initial.id,
    name: initial.name,
    short: initial.short,
    description: initial.description,
    icon: initial.icon,
    order: initial.order,
    visible: initial.visible,
  });
  const [idTouched, setIdTouched] = useState(!isNew);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const set = <K extends keyof Category>(key: K, value: Category[K]) =>
    setC((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'name' && !idTouched) next.id = slugify(String(value)).slice(0, 60);
      return next;
    });

  async function save() {
    setBusy(true);
    setMsg(null);
    const res = await saveCategoryAction(c, isNew).catch(() => null);
    setBusy(false);
    if (!res) return setMsg({ text: 'Could not reach the server.', bad: true });
    if (!res.ok) {
      setErrors(res.fieldErrors ?? {});
      return setMsg({ text: res.error, bad: true });
    }
    setErrors({});
    setMsg({ text: 'Saved. The site updates within a few seconds.' });
    onSaved(c);
  }

  async function remove() {
    if (!window.confirm(`Delete the category “${c.name}”? This cannot be undone.`)) return;
    setBusy(true);
    const res = await deleteCategoryAction(c.id).catch(() => null);
    setBusy(false);
    if (!res || !res.ok) return setMsg({ text: res?.error ?? 'Could not reach the server.', bad: true });
    onDeleted();
  }

  const fc = (k: string) => `field${errors[k] ? ' has-error' : ''}`;
  return (
    <form
      style={{ marginTop: 14 }}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      noValidate
    >
      <div className="form-grid form-grid-2">
        <label className={fc('name')}>
          <span>Name</span>
          <input className="input" value={c.name} onChange={(e) => set('name', e.target.value)} maxLength={60} placeholder="e.g. AI Music Tools" />
          {errors.name ? <span className="error">{errors.name}</span> : null}
        </label>
        <label className={fc('short')}>
          <span>Short name</span>
          <input className="input" value={c.short} onChange={(e) => set('short', e.target.value)} maxLength={24} placeholder="e.g. Music" />
          <span className="hint">Shown on chips and cards.</span>
          {errors.short ? <span className="error">{errors.short}</span> : null}
        </label>
        <label className={fc('id')}>
          <span>Page address</span>
          <input
            className="input"
            value={c.id}
            readOnly={!isNew}
            onChange={(e) => {
              setIdTouched(true);
              set('id', e.target.value.toLowerCase());
            }}
            maxLength={60}
            autoCapitalize="none"
          />
          <span className="hint">/category/{c.id || '…'}{isNew ? '' : ' — fixed so links keep working'}</span>
          {errors.id ? <span className="error">{errors.id}</span> : null}
        </label>
        <label className={fc('order')}>
          <span>Position</span>
          <input className="input" type="number" inputMode="numeric" min={0} max={999} value={c.order} onChange={(e) => set('order', Number(e.target.value))} />
          <span className="hint">Lower numbers come first.</span>
          {errors.order ? <span className="error">{errors.order}</span> : null}
        </label>
      </div>
      <label className={fc('description')}>
        <span>Description</span>
        <textarea className="textarea" style={{ minHeight: 80 }} value={c.description} onChange={(e) => set('description', e.target.value)} maxLength={300} />
        {errors.description ? <span className="error">{errors.description}</span> : null}
      </label>
      <div className={fc('icon')}>
        <span className="field-label">Icon</span>
        <div className="chip-row chip-row-wrap" role="radiogroup" aria-label="Icon">
          {CATEGORY_ICON_NAMES.map((name) => (
            <button
              key={name}
              type="button"
              className="chip"
              role="radio"
              aria-checked={c.icon === name}
              aria-label={name}
              title={name}
              onClick={() => set('icon', name)}
            >
              <CategoryIcon icon={name} size={16} />
            </button>
          ))}
        </div>
        {errors.icon ? <span className="error">{errors.icon}</span> : null}
      </div>
      <label className="check">
        <input type="checkbox" checked={c.visible} onChange={(e) => set('visible', e.target.checked)} />
        <span>
          <strong>Show on the site</strong>
          <small>Hidden categories and their tools disappear from the site. Empty categories are always hidden.</small>
        </span>
      </label>
      <div className="row" style={{ marginTop: 0, alignItems: 'center' }}>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
          {isNew ? 'Create category' : 'Save'}
        </button>
        {!isNew ? (
          <button
            type="button"
            className="btn btn-danger"
            disabled={busy || !canDelete}
            onClick={remove}
            title={canDelete ? undefined : 'Move its tools to another category first'}
          >
            <Trash2 size={15} aria-hidden="true" /> Delete
          </button>
        ) : null}
        {msg ? (
          <span className={`save-msg${msg.bad ? ' is-bad' : ' is-ok'}`} role="status">
            {msg.text}
          </span>
        ) : null}
      </div>
      {!isNew && !canDelete ? <p className="hint">To delete this category, first move its tools (including any in the bin) to another one.</p> : null}
    </form>
  );
}
