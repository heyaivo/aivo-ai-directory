'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CircleCheck, CircleX, LoaderCircle, Search } from 'lucide-react';
import { importDraftsAction, previewImportAction } from '@/app/admin/actions';
import type { DraftResult } from '@/lib/hf';

const MAX = 20;

export function ImportForm({ categories, defaultCategory }: { categories: { id: string; name: string }[]; defaultCategory: string }) {
  const [text, setText] = useState('');
  const [category, setCategory] = useState(defaultCategory);
  const [preview, setPreview] = useState<DraftResult[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [done, setDone] = useState<DraftResult[] | null>(null);
  const [busy, setBusy] = useState<'preview' | 'import' | null>(null);
  const [error, setError] = useState('');

  const entries = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  async function lookUp() {
    setBusy('preview');
    setError('');
    setDone(null);
    const res = await previewImportAction(entries.slice(0, MAX), category).catch(() => null);
    setBusy(null);
    if (!res) return setError('Could not reach the server. Check your connection and try again.');
    if (!res.ok) return setError(res.fieldErrors?.category ?? res.error);
    setPreview(res.data);
    setPicked(new Set(res.data.filter((r) => r.ok && r.id).map((r) => r.id as string)));
  }

  async function add() {
    if (!preview) return;
    const ids = preview.filter((r) => r.ok && r.id && picked.has(r.id)).map((r) => r.id as string);
    if (!ids.length) return setError('Tick at least one model to add.');
    setBusy('import');
    setError('');
    const res = await importDraftsAction(ids, category).catch(() => null);
    setBusy(null);
    if (!res) return setError('Could not reach the server. Nothing was added.');
    if (!res.ok) return setError(res.error);
    setDone(res.data);
    setPreview(null);
    setText('');
  }

  return (
    <>
      <fieldset className="form-card">
        <legend>1. Paste Hugging Face models</legend>
        <label className="field">
          <span>Model links or ids</span>
          <textarea
            className="textarea textarea-mono"
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'https://huggingface.co/Qwen/Qwen3.8-27B\nmlabonne/gemma-3-27b-it-abliterated-GGUF'}
            autoCapitalize="none"
            spellCheck={false}
          />
          <span className="hint">
            One per line, up to {MAX} at a time. {entries.length > MAX ? `Only the first ${MAX} will be used.` : `${entries.length} entered.`}
          </span>
        </label>
        <label className="field">
          <span>Category</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn btn-primary" style={{ marginBottom: 16 }} disabled={!entries.length || busy !== null} onClick={lookUp}>
          {busy === 'preview' ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : <Search size={16} aria-hidden="true" />}
          {busy === 'preview' ? 'Checking on Hugging Face…' : 'Look them up'}
        </button>
      </fieldset>

      {error ? (
        <p className="save-msg is-bad" role="alert">
          {error}
        </p>
      ) : null}

      {preview ? (
        <section className="form-card" aria-labelledby="preview-h">
          <h2 id="preview-h">2. Check what was found</h2>
          <p className="hint" style={{ marginTop: -6, marginBottom: 14 }}>
            Every fact below comes straight from Hugging Face, HuggingChat and OpenRouter. A demo link is only added when the publisher’s own Space is running. Models are
            added as drafts, so you can review the wording before publishing.
          </p>
          {preview.map((r) => (
            <div key={r.input} className={`draft-card${r.ok ? '' : ' is-error'}`}>
              {r.ok && r.tool && r.id ? (
                <label className="check" style={{ margin: 0, background: 'transparent', border: 0, padding: 0 }}>
                  <input
                    type="checkbox"
                    checked={picked.has(r.id)}
                    onChange={(e) =>
                      setPicked((p) => {
                        const next = new Set(p);
                        if (e.target.checked) next.add(r.id as string);
                        else next.delete(r.id as string);
                        return next;
                      })
                    }
                  />
                  <span>
                    <strong>{r.tool.name}</strong>
                    <small>
                      {r.id} → /tools/{r.tool.slug}
                    </small>
                    <ul>
                      {r.facts?.map((fact) => (
                        <li key={fact}>{fact}</li>
                      ))}
                    </ul>
                  </span>
                </label>
              ) : (
                <p style={{ margin: 0 }}>
                  <CircleX size={15} aria-hidden="true" style={{ color: 'var(--bad)', verticalAlign: '-2px' }} /> <strong>{r.id ?? r.input}</strong>
                  <br />
                  <span className="small muted">{r.error}</span>
                </p>
              )}
            </div>
          ))}
          <button type="button" className="btn btn-primary" style={{ margin: '16px 0' }} disabled={busy !== null || !picked.size} onClick={add}>
            {busy === 'import' ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : null}
            {busy === 'import' ? 'Adding…' : `Add ${picked.size} as draft${picked.size === 1 ? '' : 's'}`}
          </button>
        </section>
      ) : null}

      {done ? (
        <section className="form-card" aria-labelledby="done-h">
          <h2 id="done-h">Done</h2>
          <ul className="admin-list" style={{ marginBottom: 16 }}>
            {done.map((r) => (
              <li key={r.input}>
                {r.ok ? <CircleCheck size={16} aria-hidden="true" style={{ color: 'var(--ok)' }} /> : <CircleX size={16} aria-hidden="true" style={{ color: 'var(--bad)' }} />}
                <span className="grow">
                  {r.ok && r.tool ? (
                    <Link className="title" href={`/admin/tools/${r.tool.slug}`}>
                      {r.tool.name}
                    </Link>
                  ) : (
                    <span className="title">{r.id ?? r.input}</span>
                  )}
                  <span className="sub">{r.ok ? 'Added as a draft — open it to review and publish' : r.error}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
