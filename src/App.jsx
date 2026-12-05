import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
  Sparkles, MessageCircle, AlertCircle,
  LayoutDashboard, History, Wand2, Upload
} from 'lucide-react';
import WishesScheduler from './components/WishesScheduler';
import AIWishGenerator from './components/AIWishGenerator';
import BulkImport      from './components/BulkImport';
import HistoryLogs     from './components/HistoryLogs';
import { API_BASE }    from './config';

const TABS = [
  { id: 'wishes',    label: 'Wishes Scheduler', Icon: LayoutDashboard },
  { id: 'ai',        label: 'AI Wishes',        Icon: Wand2 },
  { id: 'import',    label: 'Bulk Import',      Icon: Upload },
  { id: 'history',   label: 'History',          Icon: History },
];

export default function App() {
  const [wishes, setWishes]         = useState([]);
  const [loadingWishes, setLoadingWishes] = useState(true);
  const [toasts, setToasts]         = useState([]);
  const [gatewayOnline, setGatewayOnline] = useState(false);
  const [activeTab, setActiveTab]   = useState('wishes');

  const addToast = (message, type = 'success') => {
    const id = Date.now() + Math.random().toString(36).slice(2, 9);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4500);
  };

  const fetchWishes = useCallback(async () => {
    try {
      setLoadingWishes(true);
      const res = await axios.get(`${API_BASE}/wishes`);
      setWishes(res.data);
      setLoadingWishes(false);
    } catch (err) {
      addToast('Failed to load wishes from database server.', 'error');
      setLoadingWishes(false);
    }
  }, []);

  const checkGatewayHealth = async () => {
    try {
      const res = await axios.get(`${API_BASE}/health`);
      setGatewayOnline(res.data.status === 'healthy');
    } catch {
      setGatewayOnline(false);
    }
  };

  useEffect(() => {
    fetchWishes();
    checkGatewayHealth();
    const interval = setInterval(checkGatewayHealth, 30000);
    return () => clearInterval(interval);
  }, [fetchWishes]);

  const handleWishSubmit = async (formData) => {
    try {
      if (formData._id) {
        // Update existing wish
        const res = await axios.put(`${API_BASE}/wishes/${formData._id}`, formData);
        setWishes(prev => prev.map(w => w._id === formData._id ? res.data : w));
        addToast(`Successfully updated scheduled wish for ${formData.contactName}.`, 'success');
      } else {
        // Create new wish
        const res = await axios.post(`${API_BASE}/wishes`, formData);
        setWishes(prev => [...prev, res.data].sort((a, b) => new Date(a.scheduledDate) - new Date(b.scheduledDate)));
        addToast(`Successfully scheduled new wish alert for ${formData.contactName}!`, 'success');
      }
    } catch (err) {
      addToast(err.response?.data?.message || 'Error saving scheduled wish.', 'error');
    }
  };

  const handleDeleteWish = async (id) => {
    if (!window.confirm('Delete this scheduled wish reminder?')) return;
    try {
      await axios.delete(`${API_BASE}/wishes/${id}`);
      setWishes(prev => prev.filter(w => w._id !== id));
      addToast('Scheduled wish reminder deleted.', 'success');
    } catch {
      addToast('Failed to delete scheduled wish.', 'error');
    }
  };

  const getStats = () => {
    const now = new Date();
    const countTodayWishes = wishes.filter(w => {
      const e = new Date(w.scheduledDate);
      return e.getUTCMonth() === now.getUTCMonth() && e.getUTCDate() === now.getUTCDate();
    }).length;

    const pendingWishes = wishes.filter(w => w.status === 'PENDING').length;

    return {
      totalWishes: wishes.length,
      pendingWishes,
      todayWishes: countTodayWishes,
    };
  };

  const stats = getStats();

  return (
    <div className="container">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <header className="header">
        <div className="logo-container">
          <div className="logo-icon"><MessageCircle size={20} /></div>
          <div>
            <h1 className="logo-text">CelebrateMate</h1>
            <p className="subtitle">WhatsApp-First Reminders · Gemini AI Prompts · Intelligent Schedulers</p>
          </div>
        </div>
        <span
          className={`badge ${gatewayOnline ? 'badge-emerald' : 'badge-pink'}`}
          style={{ padding: '0.4rem 0.8rem', display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <span style={{
            display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%',
            backgroundColor: gatewayOnline ? 'var(--accent-emerald)' : 'var(--accent-rose)',
            boxShadow: gatewayOnline ? '0 0 8px #10b981' : '0 0 8px #f43f5e',
          }} />
          Wappfly Gateway: {gatewayOnline ? 'Online' : 'Offline'}
        </span>
      </header>

      {/* ── Stats Row ──────────────────────────────────────────────────── */}
      <div className="stats-container">
        <div className="stat-box glass-card">
          <div className="stat-value">{stats.totalWishes}</div>
          <div className="stat-label">Wishes Scheduled</div>
        </div>
        <div className="stat-box glass-card">
          <div className="stat-value">{stats.pendingWishes}</div>
          <div className="stat-label">Pending Wishes</div>
        </div>
        <div className="stat-box glass-card">
          <div className="stat-value">{stats.todayWishes}</div>
          <div className="stat-label">Events Due Today</div>
        </div>
        <div className="stat-box glass-card">
          <div className="stat-value" style={{ fontSize: '0.95rem', color: 'var(--accent-emerald)' }}>WhatsApp Engine</div>
          <div className="stat-label">Primary Gateway</div>
        </div>
      </div>

      {/* ── Tab Navigation ─────────────────────────────────────────────── */}
      <nav className="tab-nav">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            className={`tab-btn ${activeTab === id ? 'tab-btn-active' : ''}`}
            onClick={() => setActiveTab(id)}
          >
            <Icon size={16} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {/* ── WISHES SCHEDULER TAB ────────────────────────────────────────── */}
      {activeTab === 'wishes' && (
        <WishesScheduler
          wishes={wishes}
          loading={loadingWishes}
          onAddOrUpdate={handleWishSubmit}
          onDelete={handleDeleteWish}
          addToast={addToast}
        />
      )}

      {/* ── AI WISHES TAB ──────────────────────────────────────────────── */}
      {activeTab === 'ai' && (
        <div style={{ maxWidth: '680px', margin: '0 auto' }}>
          <AIWishGenerator addToast={addToast} />
        </div>
      )}

      {/* ── BULK IMPORT TAB ────────────────────────────────────────────── */}
      {activeTab === 'import' && (
        <div style={{ maxWidth: '700px', margin: '0 auto' }}>
          <BulkImport addToast={addToast} onImportComplete={() => { fetchWishes(); setActiveTab('wishes'); }} />
        </div>
      )}

      {/* ── HISTORY TAB ────────────────────────────────────────────────── */}
      {activeTab === 'history' && (
        <HistoryLogs addToast={addToast} />
      )}

      {/* ── Toast Stack ────────────────────────────────────────────────── */}
      <div className="toast-container">
        {toasts.map(toast => (
          <div key={toast.id} className={`toast toast-${toast.type}`}>
            {toast.type === 'success'
              ? <Sparkles size={16} style={{ color: 'var(--accent-emerald)' }} />
              : <AlertCircle size={16} style={{ color: 'var(--accent-rose)' }} />
            }
            <div>{toast.message}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
