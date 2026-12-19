import React, { useState } from 'react';
import axios from 'axios';
import {
  User, Smartphone, Calendar, Clock,
  ChevronRight, ChevronLeft, Send,
  Trash2, Edit2, Wand2, MessageCircle, Loader2
} from 'lucide-react';
import { API_BASE } from '../config';

const CATEGORIES = ['Birthday', 'Anniversary', 'Graduation', 'Wedding', 'Promotion', 'Farewell', 'New Year', 'Festival'];
const RELATIONSHIPS = ['Best Friend', 'Parent', 'Sibling', 'Partner', 'Colleague', 'Professional', 'Mentor', 'Child'];
const TONES = ['Emotional', 'Funny', 'Professional', 'Short'];
const LANGUAGES = ['English', 'Hindi', 'Spanish', 'French', 'German', 'Portuguese', 'Bengali', 'Tamil'];
const STEP_LABELS = ['Contact', 'Message', 'Schedule', 'Confirm'];

export default function WishesScheduler({ wishes, loading, onAddOrUpdate, onDelete, addToast }) {
  const [step, setStep] = useState(1);
  const [editingId, setEditingId] = useState(null);

  const [contactName, setContactName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [category, setCategory] = useState('Birthday');

  const [relationship, setRelationship] = useState('Best Friend');
  const [tone, setTone] = useState('Emotional');
  const [language, setLanguage] = useState('English');
  const [generating, setGenerating] = useState(false);
  const [generatedMessage, setGeneratedMessage] = useState('');

  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('09:00');

  const [testingId, setTestingId] = useState(null);

  const resetForm = () => {
    setContactName('');
    setPhoneNumber('');
    setCategory('Birthday');
    setRelationship('Best Friend');
    setTone('Emotional');
    setLanguage('English');
    setGeneratedMessage('');
    setScheduledDate('');
    setScheduledTime('09:00');
    setStep(1);
  };

  const startEdit = (wish) => {
    setEditingId(wish._id);
    setContactName(wish.contactName);
    setPhoneNumber(wish.phoneNumber);
    setCategory(wish.category || 'Birthday');
    setLanguage(wish.language || 'English');
    setGeneratedMessage(wish.generatedMessage);

    if (wish.scheduledDate) {
      const d = new Date(wish.scheduledDate);
      const year = d.getUTCFullYear();
      const month = String(d.getUTCMonth() + 1).padStart(2, '0');
      const day = String(d.getUTCDate()).padStart(2, '0');
      setScheduledDate(`${year}-${month}-${day}`);
    } else {
      setScheduledDate('');
    }

    setScheduledTime(wish.scheduledTime || '09:00');
    setStep(1);
    addToast(`Loaded "${wish.contactName}" into editor.`, 'success');
  };

  const cancelEdit = () => {
    setEditingId(null);
    resetForm();
  };

  const handleGenerateAI = async () => {
    if (!contactName.trim()) {
      addToast('Enter the recipient name in Step 1 first.', 'error');
      setStep(1);
      return;
    }
    setGenerating(true);
    try {
      const res = await axios.post(`${API_BASE}/ai/generate-wish`, {
        name: contactName,
        eventType: category,
        relationship,
        tone,
        language,
      });
      setGeneratedMessage(res.data.wish);
      addToast(
        res.data.cached
          ? `Draft loaded from Redis cache in ${res.data.latencyMs}ms (${language}).`
          : `Draft message generated in ${language}.`,
        'success'
      );
    } catch {
      addToast('Could not generate draft. Check your Gemini API key.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const validateStep = (s) => {
    if (s === 1) {
      if (!contactName.trim()) return 'Recipient name is required.';
      if (!/^\+[1-9]\d{1,14}$/.test(phoneNumber)) return 'Use E.164 format for phone number (e.g. +919876543210).';
    }
    if (s === 2 && !generatedMessage.trim()) {
      return 'Write or generate a greeting message.';
    }
    if (s === 3) {
      if (!scheduledDate) return 'Choose a scheduled date.';
      if (!scheduledTime) return 'Choose a scheduled time.';
    }
    return null;
  };

  const handleNext = () => {
    const errorMsg = validateStep(step);
    if (errorMsg) {
      addToast(errorMsg, 'error');
      return;
    }
    setStep(prev => Math.min(prev + 1, 4));
  };

  const handleBack = () => {
    setStep(prev => Math.max(prev - 1, 1));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errorMsg = validateStep(1) || validateStep(2) || validateStep(3);
    if (errorMsg) {
      addToast(errorMsg, 'error');
      return;
    }

    const payload = {
      contactName,
      phoneNumber,
      category,
      scheduledDate: new Date(scheduledDate),
      scheduledTime,
      generatedMessage,
      language,
      channels: { whatsapp: true },
      status: 'PENDING',
    };

    if (editingId) payload._id = editingId;

    onAddOrUpdate(payload);
    resetForm();
    setEditingId(null);
  };

  const handleQuickTest = async (wishId) => {
    setTestingId(wishId);
    try {
      const res = await axios.post(`${API_BASE}/wishes/${wishId}/test-whatsapp`);
      if (res.data.success) {
        addToast('Test WhatsApp message sent.', 'success');
      } else {
        throw new Error(res.data.message);
      }
    } catch (err) {
      addToast(`Test failed: ${err.response?.data?.message || err.message}`, 'error');
    } finally {
      setTestingId(null);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'FIRED':
        return <span className="badge badge-green">Sent</span>;
      case 'PROCESSING':
        return <span className="badge badge-blue">Sending</span>;
      case 'FAILED':
        return <span className="badge badge-red">Failed</span>;
      default:
        return <span className="badge badge-amber">Scheduled</span>;
    }
  };

  return (
    <main className="workspace-grid">
      {/* Left: Wish Composer */}
      <section className="surface-card" style={{ padding: '1.35rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 className="section-heading">
            {editingId ? 'Edit Scheduled Wish' : 'Schedule a Wish'}
          </h2>
          <span className="badge badge-neutral">Step {step} of 4</span>
        </div>

        <div className="step-bar">
          {STEP_LABELS.map((label, idx) => {
            const num = idx + 1;
            const cls = step === num ? 'active' : step > num ? 'done' : '';
            return (
              <button
                key={label}
                type="button"
                className={`step-pill ${cls}`}
                onClick={() => {
                  if (num < step) setStep(num);
                }}
              >
                {num}. {label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit}>
          {step === 1 && (
            <div>
              <div className="form-group">
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <User size={13} /> Recipient Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Ananya Sharma"
                  className="form-control"
                  value={contactName}
                  onChange={e => setContactName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Smartphone size={13} /> WhatsApp Number (E.164)
                </label>
                <input
                  type="tel"
                  placeholder="+919876543210"
                  className="form-control mono"
                  value={phoneNumber}
                  onChange={e => setPhoneNumber(e.target.value)}
                  required
                />
              </div>

              <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                <label className="form-label">Occasion</label>
                <select className="form-control" value={category} onChange={e => setCategory(e.target.value)}>
                  {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem', marginBottom: '0.85rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Relationship</label>
                  <select className="form-control" value={relationship} onChange={e => setRelationship(e.target.value)}>
                    {RELATIONSHIPS.map(rel => <option key={rel} value={rel}>{rel}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Tone</label>
                  <select className="form-control" value={tone} onChange={e => setTone(e.target.value)}>
                    {TONES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Language</label>
                  <select className="form-control" value={language} onChange={e => setLanguage(e.target.value)}>
                    {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-dark btn-block"
                onClick={handleGenerateAI}
                disabled={generating}
                style={{ marginBottom: '1rem' }}
              >
                {generating ? <Loader2 size={14} className="spinner" /> : <Wand2 size={14} />}
                {generating ? 'Drafting message...' : 'Draft with AI'}
              </button>

              <div className="form-group">
                <label className="form-label">Message Text</label>
                <textarea
                  rows={4}
                  placeholder="Write your message or draft one above..."
                  className="form-control"
                  value={generatedMessage}
                  onChange={e => setGeneratedMessage(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <div className="form-group">
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Calendar size={13} /> Date
                </label>
                <input
                  type="date"
                  className="form-control"
                  value={scheduledDate}
                  onChange={e => setScheduledDate(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Clock size={13} /> Time (24h)
                </label>
                <input
                  type="time"
                  className="form-control"
                  value={scheduledTime}
                  onChange={e => setScheduledTime(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          {step === 4 && (
            <div style={{ marginBottom: '1.15rem' }}>
              <div style={{
                padding: '0.85rem',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                marginBottom: '0.85rem',
                fontSize: '0.84rem',
              }}>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>
                  {contactName} · <span className="mono" style={{ fontWeight: 500 }}>{phoneNumber}</span>
                </div>
                <div style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', marginBottom: '0.5rem' }}>
                  {category} · {scheduledDate} at {scheduledTime}
                </div>
                <div style={{ color: 'var(--text-primary)', background: 'var(--bg-surface)', padding: '0.6rem 0.75rem', borderRadius: '6px', border: '1px solid var(--border-subtle)', whiteSpace: 'pre-wrap' }}>
                  {generatedMessage}
                </div>
              </div>

              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.7rem 0.85rem',
                background: 'var(--brand-tint)',
                border: '1px solid var(--brand-border)',
                borderRadius: 'var(--radius-md)',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MessageCircle size={16} style={{ color: 'var(--brand)' }} />
                  <div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)' }}>WhatsApp Dispatch</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Queued in Redis via BullMQ worker</div>
                  </div>
                </div>
                <span className="badge badge-green">Enabled</span>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '0.5rem' }}>
            {step > 1 && (
              <button type="button" className="btn btn-secondary" onClick={handleBack}>
                <ChevronLeft size={14} /> Back
              </button>
            )}
            {editingId && (
              <button type="button" className="btn btn-danger-ghost" onClick={cancelEdit}>
                Cancel
              </button>
            )}
            {step < 4 ? (
              <button type="button" className="btn btn-primary" onClick={handleNext} style={{ marginLeft: 'auto' }}>
                Continue <ChevronRight size={14} />
              </button>
            ) : (
              <button type="submit" className="btn btn-primary" style={{ marginLeft: 'auto' }}>
                <Send size={14} /> {editingId ? 'Save Changes' : 'Schedule Wish'}
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Right: Scheduled List */}
      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
          <div>
            <h2 className="page-title">Scheduled Wishes</h2>
            <p className="page-subtitle">Automatic WhatsApp messages queued for delivery</p>
          </div>
          <span className="badge badge-neutral">{wishes.length} total</span>
        </div>

        {loading ? (
          <div className="surface-card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            <Loader2 size={24} className="spinner" style={{ margin: '0 auto 0.65rem', color: 'var(--brand)' }} />
            <div style={{ fontSize: '0.85rem' }}>Loading scheduled wishes...</div>
          </div>
        ) : wishes.length === 0 ? (
          <div className="empty-state">
            <Calendar size={34} style={{ color: '#a1a1aa' }} />
            <h3>No wishes scheduled yet</h3>
            <p>Use the form on the left to schedule your first WhatsApp greeting.</p>
          </div>
        ) : (
          <div className="cards-grid">
            {wishes.map(wish => {
              const isTesting = testingId === wish._id;
              return (
                <article key={wish._id} className="wish-card" style={{ padding: '1.15rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div>
                      <h3 style={{ fontSize: '0.98rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {wish.contactName}
                      </h3>
                      <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {wish.phoneNumber}
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                      {getStatusBadge(wish.status)}
                      <span className="badge badge-neutral">{wish.category}</span>
                    </div>
                  </div>

                  <div style={{
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-subtle)',
                    padding: '0.7rem 0.8rem',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '0.83rem',
                    color: 'var(--text-secondary)',
                    marginBottom: '0.85rem',
                    whiteSpace: 'pre-wrap',
                    lineHeight: 1.5,
                  }}>
                    {wish.generatedMessage}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: '0.85rem' }}>
                    <span className="badge badge-green">WhatsApp</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <Calendar size={12} />
                      {new Date(wish.scheduledDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}
                      <Clock size={12} style={{ marginLeft: '4px' }} />
                      <span className="mono">{wish.scheduledTime}</span>
                    </span>
                  </div>

                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    borderTop: '1px solid var(--border-subtle)',
                    paddingTop: '0.75rem',
                    gap: '8px',
                  }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleQuickTest(wish._id)}
                      disabled={isTesting}
                    >
                      {isTesting ? 'Sending...' : 'Send test'}
                    </button>

                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => startEdit(wish)}
                        title="Edit wish"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        onClick={() => onDelete(wish._id)}
                        title="Delete wish"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
