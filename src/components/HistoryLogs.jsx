import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { RefreshCw, RotateCcw, Inbox, Trash2 } from 'lucide-react';
import { API_BASE } from '../config';

const STATUS_BADGE = {
  Sent:      'badge-green',
  Delivered: 'badge-green',
  Read:      'badge-blue',
  Failed:    'badge-red',
  Pending:   'badge-amber',
};

export default function HistoryLogs({ addToast }) {
  const [logs, setLogs]         = useState([]);
  const [total, setTotal]       = useState(0);
  const [loading, setLoading]   = useState(true);
  const [filter, setFilter]     = useState('All');
  const [retrying, setRetrying] = useState(null);
  const [clearing, setClearing] = useState(false);
  const [syncing, setSyncing]   = useState(false);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: 100 });
      if (filter !== 'All') params.set('status', filter);
      const res = await axios.get(`${API_BASE}/logs?${params}`);
      setLogs(res.data.logs);
      setTotal(res.data.total);
    } catch {
      addToast('Failed to load delivery history.', 'error');
    } finally {
      setLoading(false);
    }
  }, [filter, addToast]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  useEffect(() => {
    const id = setInterval(fetchLogs, 30000);
    return () => clearInterval(id);
  }, [fetchLogs]);

  const handleRetry = async (log) => {
    setRetrying(log._id);
    try {
      const res = await axios.post(`${API_BASE}/logs/${log._id}/retry`);
      addToast(res.data.message, res.data.success ? 'success' : 'error');
      fetchLogs();
    } catch (err) {
      addToast(`Retry failed: ${err.response?.data?.message || err.message}`, 'error');
    } finally {
      setRetrying(null);
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Clear all delivery logs? This cannot be undone.')) return;
    setClearing(true);
    try {
      await axios.delete(`${API_BASE}/logs`);
      setLogs([]);
      setTotal(0);
      addToast('All delivery logs cleared.', 'success');
    } catch {
      addToast('Failed to clear logs.', 'error');
    } finally {
      setClearing(false);
    }
  };

  const handleSyncStatuses = async () => {
    setSyncing(true);
    try {
      const res = await axios.post(`${API_BASE}/whatsapp/sync-statuses`);
      addToast(`Checked ${res.data.checked} logs (${res.data.updated} updated).`, 'success');
      fetchLogs();
    } catch (err) {
      addToast(`Sync failed: ${err.response?.data?.message || err.message}`, 'error');
    } finally {
      setSyncing(false);
    }
  };

  const formatDate = (d) =>
    new Date(d).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const counts = {
    All: total,
    Sent: logs.filter(l => l.status === 'Sent').length,
    Delivered: logs.filter(l => l.status === 'Delivered').length,
    Read: logs.filter(l => l.status === 'Read').length,
    Failed: logs.filter(l => l.status === 'Failed').length,
    Pending: logs.filter(l => l.status === 'Pending').length,
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 className="page-title">Delivery Log</h2>
          <p className="page-subtitle">{total} recorded dispatches · refreshes every 30s</p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleSyncStatuses} disabled={syncing}>
            <RefreshCw size={13} className={syncing ? 'spinner' : ''} />
            {syncing ? 'Syncing...' : 'Sync Twilio Status'}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={fetchLogs} title="Refresh">
            <RefreshCw size={13} />
          </button>
          <button
            type="button"
            className="btn btn-danger-ghost btn-sm"
            onClick={handleClearAll}
            disabled={clearing || !logs.length}
          >
            <Trash2 size={13} /> Clear All
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div style={{ display: 'flex', gap: '6px', marginBottom: '1rem', flexWrap: 'wrap' }}>
        {['All', 'Sent', 'Delivered', 'Read', 'Failed', 'Pending'].map(s => (
          <button
            key={s}
            type="button"
            className={`chip-btn ${filter === s ? 'active' : ''}`}
            onClick={() => setFilter(s)}
          >
            {s} {counts[s] !== undefined && `(${counts[s]})`}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="surface-card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          <RefreshCw size={22} className="spinner" style={{ margin: '0 auto 0.65rem', color: 'var(--brand)' }} />
          <div style={{ fontSize: '0.85rem' }}>Loading delivery records...</div>
        </div>
      ) : logs.length === 0 ? (
        <div className="empty-state">
          <Inbox size={34} style={{ color: '#a1a1aa' }} />
          <h3>No delivery records yet</h3>
          <p>Sent, queued, and failed WhatsApp dispatches will show up here.</p>
        </div>
      ) : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Recipient</th>
                <th>Message</th>
                <th>Source</th>
                <th>Time</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {logs.map(log => {
                const isRetrying = retrying === log._id;
                return (
                  <tr key={log._id}>
                    <td>
                      <span
                        className={`badge ${STATUS_BADGE[log.status] || 'badge-amber'}`}
                        title={log.twilioSid ? `SID: ${log.twilioSid}` : undefined}
                      >
                        {log.status}
                      </span>
                      {log.status === 'Failed' && log.errorDetails && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--danger)', marginTop: '4px', maxWidth: '180px' }}>
                          {log.errorDetails}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{log.recipient}</div>
                      {log.twilioSid && (
                        <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          {log.twilioSid}
                        </div>
                      )}
                    </td>
                    <td style={{ maxWidth: '280px' }}>
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-secondary)' }} title={log.message}>
                        {log.message}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-neutral">{log.dispatchType || 'Manual Test'}</span>
                    </td>
                    <td className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {formatDate(log.timestamp)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {(log.status === 'Failed' || log.status === 'Pending') && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleRetry(log)}
                          disabled={isRetrying}
                        >
                          <RotateCcw size={12} className={isRetrying ? 'spinner' : ''} />
                          {isRetrying ? 'Retrying...' : 'Retry'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
