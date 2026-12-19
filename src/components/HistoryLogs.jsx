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

const FILTER_STATUSES = ['All', 'Sent', 'Delivered', 'Read', 'Failed', 'Pending'];
const EMPTY_COUNTS = { All: 0, Sent: 0, Delivered: 0, Read: 0, Failed: 0, Pending: 0 };

export default function HistoryLogs({ addToast }) {
  const [logs, setLogs]         = useState([]);
  const [total, setTotal]       = useState(0);
  const [counts, setCounts]     = useState(EMPTY_COUNTS);
  const [loading, setLoading]   = useState(true);
  const [filter, setFilter]     = useState('All');
  const [retrying, setRetrying] = useState(null);
  const [clearing, setClearing] = useState(false);
  const [syncing, setSyncing]   = useState(false);

  const fetchCounts = useCallback(async () => {
    try {
      const results = await Promise.all(
        FILTER_STATUSES.map(async (s) => {
          const params = new URLSearchParams({ limit: 1 });
          if (s !== 'All') params.set('status', s);
          const res = await axios.get(`${API_BASE}/logs?${params}`);
          return [s, res.data.total ?? 0];
        })
      );
      setCounts(Object.fromEntries(results));
    } catch {
      // Keep previous counts if summary fetch fails
    }
  }, []);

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

  const refreshAll = useCallback(() => {
    fetchLogs();
    fetchCounts();
  }, [fetchLogs, fetchCounts]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  useEffect(() => {
    fetchCounts();
  }, [fetchCounts]);

  useEffect(() => {
    const id = setInterval(refreshAll, 30000);
    return () => clearInterval(id);
  }, [refreshAll]);

  const handleRetry = async (log) => {
    setRetrying(log._id);
    try {
      const res = await axios.post(`${API_BASE}/logs/${log._id}/retry`);
      addToast(res.data.message, res.data.success ? 'success' : 'error');
      refreshAll();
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
      setCounts(EMPTY_COUNTS);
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
      const discoveredNote = res.data.discovered > 0 ? `, ${res.data.discovered} discovered` : '';
      addToast(`Checked ${res.data.checked} logs (${res.data.updated} updated${discoveredNote}).`, 'success');
      refreshAll();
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

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 className="page-title">Delivery Log</h2>
          <p className="page-subtitle">
            {filter === 'All' ? counts.All : `${total} of ${counts.All}`} recorded dispatches · refreshes every 30s
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleSyncStatuses} disabled={syncing}>
            <RefreshCw size={13} className={syncing ? 'spinner' : ''} />
            {syncing ? 'Syncing...' : 'Sync Twilio Status'}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={refreshAll} title="Refresh">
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
        {FILTER_STATUSES.map(s => (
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
                const displayMsgId = log.twilioSid || log.providerMessageId;
                const isUnknownOutcome = log.status === 'Pending' && log.deliveryStatus === 'unknown';
                const isDispatching = log.status === 'Pending' && log.deliveryStatus === 'dispatching';
                const canRetry =
                  log.status === 'Failed' ||
                  (log.status === 'Pending' && !displayMsgId && !isUnknownOutcome && !isDispatching);
                const badgeLabel = isUnknownOutcome
                  ? 'Unknown'
                  : isDispatching
                  ? 'Dispatching'
                  : log.status;
                return (
                  <tr key={log._id}>
                    <td>
                      <span
                        className={`badge ${STATUS_BADGE[log.status] || 'badge-amber'}`}
                        title={
                          displayMsgId
                            ? `ID: ${displayMsgId} (${log.deliveryStatus || log.status})`
                            : log.deliveryStatus
                            ? `Delivery status: ${log.deliveryStatus}`
                            : undefined
                        }
                      >
                        {badgeLabel}
                      </span>
                      {(log.status === 'Failed' || isUnknownOutcome) && log.errorDetails && (
                        <div
                          style={{
                            fontSize: '0.72rem',
                            color: isUnknownOutcome ? 'var(--text-muted)' : 'var(--danger)',
                            marginTop: '4px',
                            maxWidth: '200px',
                          }}
                        >
                          {log.errorDetails}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{log.recipient}</div>
                      {displayMsgId && (
                        <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          {displayMsgId}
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
                      {canRetry && (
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
                      {!canRetry && log.status === 'Pending' && displayMsgId && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          Awaiting status
                        </span>
                      )}
                      {!canRetry && isUnknownOutcome && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          Sync to check
                        </span>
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
