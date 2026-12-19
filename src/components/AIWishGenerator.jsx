import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Copy, Check, Loader2, PenLine, ExternalLink, RefreshCw } from 'lucide-react';
import { API_BASE } from '../config';

const RELATIONSHIPS = ['Best Friend', 'Parent', 'Sibling', 'Partner', 'Colleague', 'Professional', 'Mentor', 'Child'];
const EVENT_TYPES   = ['Birthday', 'Anniversary', 'Graduation', 'Wedding', 'Promotion', 'Farewell', 'New Year', 'Festival'];
const TONES         = ['Emotional', 'Funny', 'Professional', 'Short'];
const LANGUAGES     = ['English', 'Hindi', 'Spanish', 'French', 'German', 'Portuguese', 'Bengali', 'Tamil'];

export default function AIWishGenerator({ addToast }) {
  const [form, setForm]                   = useState({ name: '', eventType: 'Birthday', relationship: 'Best Friend', tone: 'Emotional', language: 'English' });
  const [wish, setWish]                   = useState('');
  const [meta, setMeta]                   = useState(null);
  const [displayedWish, setDisplayedWish] = useState('');
  const [loading, setLoading]             = useState(false);
  const [copied, setCopied]               = useState(false);
  const [error, setError]                 = useState('');
  const typewriterRef                     = useRef(null);

  useEffect(() => {
    if (!wish) return;
    setDisplayedWish('');
    let i = 0;
    clearInterval(typewriterRef.current);
    typewriterRef.current = setInterval(() => {
      setDisplayedWish(wish.slice(0, i + 1));
      i++;
      if (i >= wish.length) clearInterval(typewriterRef.current);
    }, 16);
    return () => clearInterval(typewriterRef.current);
  }, [wish]);

  const handleChange = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
    setError('');
  };

  const handleGenerate = async (bypassCache = false) => {
    if (!form.name.trim()) {
      setError('Please enter the recipient name.');
      return;
    }
    setLoading(true);
    setError('');
    setWish('');
    setMeta(null);

    try {
      const res = await axios.post(`${API_BASE}/ai/generate-wish`, {
        ...form,
        bypassCache,
      });
      setWish(res.data.wish);
      setMeta({
        cached: res.data.cached,
        latencyMs: res.data.latencyMs,
        language: res.data.language || form.language,
      });
      addToast(
        res.data.cached
          ? `Served ${form.language} wish from Redis cache (${res.data.latencyMs}ms).`
          : `Message drafted for ${form.name} in ${form.language}.`,
        'success'
      );
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to generate wish. Check GEMINI_API_KEY.';
      setError(msg);
      addToast(`AI error: ${msg}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!displayedWish) return;
    navigator.clipboard.writeText(displayedWish);
    setCopied(true);
    addToast('Copied to clipboard.', 'success');
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="surface-card" style={{ padding: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
        <div>
          <h2 className="page-title">AI Message Writer</h2>
          <p className="page-subtitle">Draft tailored greetings with Gemini before scheduling</p>
        </div>
        <span className="badge badge-neutral">Gemini 2.5 Flash</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.85rem', marginBottom: '1rem' }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Recipient Name</label>
          <input
            type="text"
            placeholder="e.g. Priya"
            className="form-control"
            value={form.name}
            onChange={e => handleChange('name', e.target.value)}
          />
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Occasion</label>
          <select
            className="form-control"
            value={form.eventType}
            onChange={e => handleChange('eventType', e.target.value)}
          >
            {EVENT_TYPES.map(e => <option key={e}>{e}</option>)}
          </select>
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Language</label>
          <select
            className="form-control"
            value={form.language}
            onChange={e => handleChange('language', e.target.value)}
          >
            {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
      </div>

      <div className="form-group">
        <label className="form-label">Relationship</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {RELATIONSHIPS.map(r => (
            <button
              key={r}
              type="button"
              className={`chip-btn ${form.relationship === r ? 'active' : ''}`}
              onClick={() => handleChange('relationship', r)}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="form-group">
        <label className="form-label">Tone</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
          {TONES.map(t => (
            <button
              key={t}
              type="button"
              className={`chip-btn ${form.tone === t ? 'active' : ''}`}
              style={{ borderRadius: 'var(--radius-sm)', padding: '0.5rem 0.4rem', textAlign: 'center' }}
              onClick={() => handleChange('tone', t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div style={{
          background: 'var(--danger-tint)',
          border: '1px solid var(--danger-border)',
          borderRadius: 'var(--radius-sm)',
          padding: '0.6rem 0.85rem',
          marginBottom: '1rem',
          fontSize: '0.83rem',
          color: 'var(--danger)',
        }}>
          {error}
        </div>
      )}

      <div style={{ display: 'flex', gap: '8px' }}>
        <button onClick={() => handleGenerate(false)} disabled={loading} className="btn btn-primary btn-block">
          {loading ? <Loader2 size={15} className="spinner" /> : <PenLine size={15} />}
          {loading ? 'Writing message...' : 'Draft Wish'}
        </button>
        {wish && (
          <button
            type="button"
            onClick={() => handleGenerate(true)}
            disabled={loading}
            className="btn btn-secondary"
            title="Bypass Redis cache and generate a fresh Gemini variation"
            style={{ whiteSpace: 'nowrap' }}
          >
            <RefreshCw size={14} /> New Variation
          </button>
        )}
      </div>

      {displayedWish && (
        <div style={{
          marginTop: '1.25rem',
          background: 'var(--bg-subtle)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-md)',
          padding: '1.1rem',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <span className="badge badge-neutral">
                {meta?.language || form.language} · {form.tone} · {form.eventType}
              </span>
              {meta && (
                <span className={`badge ${meta.cached ? 'badge-green' : 'badge-blue'}`}>
                  {meta.cached ? `Redis Cache Hit · ${meta.latencyMs}ms` : `Gemini Live · ${meta.latencyMs}ms`}
                </span>
              )}
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy}>
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          <p style={{ color: 'var(--text-primary)', fontSize: '0.94rem', lineHeight: 1.65, margin: 0 }}>
            {displayedWish}
            {displayedWish.length < wish.length && (
              <span style={{
                display: 'inline-block',
                width: '2px',
                height: '1em',
                background: 'var(--brand)',
                marginLeft: '2px',
                animation: 'blink 0.8s step-end infinite',
                verticalAlign: 'text-bottom',
              }} />
            )}
          </p>

          <a
            href={`${API_BASE}/card/generate?name=${encodeURIComponent(form.name)}&eventType=${encodeURIComponent(form.eventType)}&message=${encodeURIComponent(displayedWish)}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              marginTop: '0.85rem',
              fontSize: '0.8rem',
              fontWeight: 600,
              color: 'var(--brand)',
              textDecoration: 'none',
            }}
          >
            Preview greeting card PNG <ExternalLink size={13} />
          </a>
        </div>
      )}
    </div>
  );
}
