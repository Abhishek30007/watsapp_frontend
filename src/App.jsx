import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
  CheckCircle2, MessageCircle, AlertCircle,
  Calendar, History, PenLine, Upload
} from 'lucide-react';
import WishesScheduler from './components/WishesScheduler';
import AIWishGenerator from './components/AIWishGenerator';
import BulkImport      from './components/BulkImport';
import HistoryLogs     from './components/HistoryLogs';
import { API_BASE }    from './config';

const TABS = [
  { id: 'wishes',  label: 'Wishes',      Icon: Calendar },
  { id: 'ai',      label: 'AI Writer',   Icon: PenLine },
  { id: 'import',  label: 'Bulk CSV',    Icon: Upload },
  { id: 'history', label: 'Delivery Log', Icon: History },
];

export default function App() {
  const [wishes, setWishes]               = useState([]);
  const [loadingWishes, setLoadingWishes] = useState(true);
  const [toasts, setToasts]               = useState([]);
  const [health, setHealth]               = useState({ online: false, redis: 'unknown' });
  const [activeTab, setActiveTab]         = useState('wishes');

  const addToast = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random().toString(36).slice(2, 9);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4500);
  }, []);

  const fetchWishes = useCallback(async () => {
    try {
      setLoadingWishes(true);
      const res = await axios.get(`${API_BASE}/wishes`);
      setWishes(res.data);
    } catch {
      addToast('Could not load scheduled wishes from server.', 'error');
    } finally {
      setLoadingWishes(false);
    }
  }, [addToast]);

  const checkGatewayHealth = useCallback(async () => {
    try {
      const res = await axios.get(`${API_BASE}/health`);
      setHealth({
        online: res.data.status === 'healthy',
        redis: res.data.redis || 'unknown',
      });
    } catch {
      setHealth({ online: false, redis: 'disconnected' });
    }
  }, []);

  useEffect(() => {
    fetchWishes();
    checkGatewayHealth();
    const interval = setInterval(checkGatewayHealth, 30000);
    return () => clearInterval(interval);
  }, [fetchWishes, checkGatewayHealth]);

  const handleWishSubmit = async (formData) => {
    try {
      if (formData._id) {
        const res = await axios.put(`${API_BASE}/wishes/${formData._id}`, formData);
        setWishes(prev => prev.map(w => w._id === formData._id ? res.data : w));
        addToast(`Updated wish for ${formData.contactName}.`, 'success');
      } else {
        const res = await axios.post(`${API_BASE}/wishes`, formData);
        setWishes(prev => [...prev, res.data].sort((a, b) => new Date(a.scheduledDate) - new Date(b.scheduledDate)));
        addToast(`Scheduled wish for ${formData.contactName}.`, 'success');
      }
    } catch (err) {
      addToast(err.response?.data?.message || 'Could not save scheduled wish.', 'error');
    }
  };

  const handleDeleteWish = async (id) => {
    if (!window.confirm('Delete this scheduled wish?')) return;
    try {
      await axios.delete(`${API_BASE}/wishes/${id}`);
      setWishes(prev => prev.filter(w => w._id !== id));
      addToast('Scheduled wish deleted.', 'success');
    } catch {
      addToast('Failed to delete scheduled wish.', 'error');
    }
  };

  const now = new Date();
  const todayWishes = wishes.filter(w => {
    const d = new Date(w.scheduledDate);
    return d.getUTCMonth() === now.getUTCMonth() && d.getUTCDate() === now.getUTCDate();
  }).length;
  const pendingWishes = wishes.filter(w => w.status === 'PENDING').length;

  return (
    <div>
      {/* Top Navigation Bar */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark">
              <MessageCircle size={17} />
            </div>
            <div>
              <div className="brand-name">CelebrateMate</div>
              <div className="brand-tagline">WhatsApp Wish Scheduler</div>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Primary navigation">
            {TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                className={`nav-tab ${activeTab === id ? 'nav-tab-active' : ''}`}
                onClick={() => setActiveTab(id)}
              >
                <Icon size={15} />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <div
            className={`status-pill ${
              !health.online ? 'offline' : health.redis === 'connected' ? 'online' : 'degraded'
            }`}
            title={
              !health.online
                ? 'Backend API is unreachable'
                : health.redis === 'connected'
                ? 'Backend API and Redis/BullMQ queue are online'
                : 'Backend API is online, but Redis is offline (scheduled jobs paused)'
            }
          >
            <span className="status-dot" />
            <span>
              {!health.online
                ? 'Backend Offline'
                : health.redis === 'connected'
                ? 'API & Queue Ready'
                : 'API Ready · Redis Offline'}
            </span>
          </div>
        </div>
      </header>

      <div className="container">
        {/* Compact Overview Strip */}
        <section className="metrics-strip" aria-label="Overview statistics">
          <div className="metric-cell">
            <div className="metric-label">Total Scheduled</div>
            <div className="metric-value">{wishes.length}</div>
          </div>
          <div className="metric-cell">
            <div className="metric-label">Pending Queue</div>
            <div className="metric-value">{pendingWishes}</div>
          </div>
          <div className="metric-cell">
            <div className="metric-label">Due Today</div>
            <div className="metric-value">{todayWishes}</div>
          </div>
          <div className="metric-cell">
            <div className="metric-label">Worker Queue</div>
            <div className="metric-value-sm">
              BullMQ · {health.redis === 'connected' ? 'Redis Connected' : 'Redis Offline'}
            </div>
          </div>
        </section>

        {activeTab === 'wishes' && (
          <WishesScheduler
            wishes={wishes}
            loading={loadingWishes}
            onAddOrUpdate={handleWishSubmit}
            onDelete={handleDeleteWish}
            addToast={addToast}
          />
        )}

        {activeTab === 'ai' && (
          <div style={{ maxWidth: '660px', margin: '0 auto' }}>
            <AIWishGenerator addToast={addToast} />
          </div>
        )}

        {activeTab === 'import' && (
          <div style={{ maxWidth: '720px', margin: '0 auto' }}>
            <BulkImport
              addToast={addToast}
              onImportComplete={() => {
                fetchWishes();
                setActiveTab('wishes');
              }}
            />
          </div>
        )}

        {activeTab === 'history' && <HistoryLogs addToast={addToast} />}
      </div>

      {/* Toast Notifications */}
      <div className="toast-container">
        {toasts.map(toast => (
          <div key={toast.id} className={`toast toast-${toast.type}`}>
            {toast.type === 'success'
              ? <CheckCircle2 size={16} style={{ color: 'var(--brand)', flexShrink: 0 }} />
              : <AlertCircle size={16} style={{ color: 'var(--danger)', flexShrink: 0 }} />
            }
            <div>{toast.message}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
