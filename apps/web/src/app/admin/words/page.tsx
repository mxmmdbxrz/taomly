'use client';

import { type FormEvent, useState } from 'react';

import { errorText, supabase } from '@/lib/supabase';
import { useLoad } from '@/lib/useLoad';

/**
 * The bad-word list used by the filter (reviews, dish names and descriptions).
 * Each entry is a word START: "бляд" also blocks "блядь", but not words that only contain it.
 */
export default function WordsPage() {
  const [word, setWord] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const { data, error, reload } = useLoad(async () => {
    const { data: d, error: e } = await supabase().from('profanity_words').select('word').order('word');
    if (e) throw e;
    return d.map((r) => r.word);
  });

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const w = word.trim().toLowerCase().replace(/ё/g, 'е');
    if (w.length < 3) {
      setMsg('Use at least 3 letters so normal words are not blocked by accident.');
      return;
    }
    const { error: err } = await supabase().from('profanity_words').insert({ word: w });
    if (err && err.code !== '23505') setMsg(errorText(err));
    else {
      setWord('');
      setMsg(null);
      reload();
    }
  };

  const remove = async (w: string) => {
    const { error: err } = await supabase().from('profanity_words').delete().eq('word', w);
    if (err) setMsg(errorText(err));
    else reload();
  };

  return (
    <div className="stack">
      <h1>Bad words</h1>
      <p className="muted">
        A text is refused when any of its words <b>starts with</b> an entry below. Dots and dashes between letters are
        ignored (“с.у.к.а” is caught). Lowercase only; Latin and Cyrillic are separate entries.
      </p>
      <form className="row" onSubmit={(e) => void add(e)}>
        <input value={word} onChange={(e) => setWord(e.target.value)} placeholder="new word start" style={{ maxWidth: 260 }} />
        <button className="btn">Add</button>
      </form>
      {msg ? <p className="error">{msg}</p> : null}
      {error ? <p className="error">{error}</p> : null}
      <div className="row">
        {data?.map((w) => (
          <span key={w} className="pill" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
            {w}
            <button
              onClick={() => void remove(w)}
              aria-label={`Remove ${w}`}
              style={{ border: 'none', background: 'none', cursor: 'pointer', color: 'inherit', padding: 0 }}
            >
              ×
            </button>
          </span>
        ))}
      </div>
    </div>
  );
}
