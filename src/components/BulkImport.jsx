import React, { useState, useCallback } from 'react';
import axios from 'axios';
import Papa from 'papaparse';
import { Upload, FileText, CheckCircle2, AlertCircle, Download, X } from 'lucide-react';
import { API_BASE } from '../config';

export default function BulkImport({ addToast, onImportComplete }) {
  const [dragging, setDragging]   = useState(false);
  const [file, setFile]           = useState(null);
  const [preview, setPreview]     = useState([]);
  const [headers, setHeaders]     = useState([]);
  const [importing, setImporting] = useState(false);
  const [result, setResult]       = useState(null);

  const processFile = useCallback((f) => {
    if (!f || !f.name.endsWith('.csv')) {
      addToast('Only .csv files are supported.', 'error');
      return;
    }
    setFile(f);
    setResult(null);

    Papa.parse(f, {
      header: true,
      skipEmptyLines: true,
      complete: ({ data, meta }) => {
        setHeaders(meta.fields || []);
        setPreview(data.slice(0, 8));
      },
    });
  }, [addToast]);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    processFile(f);
  }, [processFile]);

  const onFileInput = (e) => {
    processFile(e.target.files?.[0]);
    e.target.value = '';
  };

  const handleImport = async () => {
    if (!file) return;
    setImporting(true);
    setResult(null);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await axios.post(`${API_BASE}/import/csv`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(res.data);
      if (res.data.imported > 0) {
        addToast(`Imported and queued ${res.data.imported} contact(s).`, 'success');
        onImportComplete?.();
      } else {
        addToast('Import finished with 0 contacts added.', 'error');
      }
    } catch (err) {
      const data = err.response?.data;
      setResult(data || { success: false, message: err.message, imported: 0, skipped: 0, errors: [] });
      addToast(`Import failed: ${data?.message || err.message}`, 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setPreview([]);
    setHeaders([]);
    setResult(null);
  };

  return (
    <div className="surface-card" style={{ padding: '1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
        <div>
          <h2 className="page-title">Bulk CSV Import</h2>
          <p className="page-subtitle">Upload a contacts spreadsheet to queue scheduled WhatsApp wishes in Redis.</p>
        </div>
        {file && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleReset} title="Clear file">
            <X size={14} /> Clear
          </button>
        )}
      </div>

      {!file && (
        <div
          onDragOver={e => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => document.getElementById('csv-file-input').click()}
          style={{
            border: `1.5px dashed ${dragging ? 'var(--brand)' : 'var(--border-strong)'}`,
            borderRadius: 'var(--radius-md)',
            padding: '2.5rem 1rem',
            textAlign: 'center',
            background: dragging ? 'var(--brand-tint)' : 'var(--bg-subtle)',
            transition: 'all 0.15s ease',
            cursor: 'pointer',
          }}
        >
          <Upload size={28} style={{ color: dragging ? 'var(--brand)' : 'var(--text-muted)', marginBottom: '0.65rem' }} />
          <p style={{ color: 'var(--text-primary)', fontWeight: 600, fontSize: '0.92rem', marginBottom: '0.25rem' }}>
            {dragging ? 'Drop CSV file here' : 'Drop your .csv file here, or click to browse'}
          </p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem', margin: 0 }}>
            Expected columns: name, phoneNumber, eventType, eventDate, notificationTime, notes
          </p>
          <input id="csv-file-input" type="file" accept=".csv" style={{ display: 'none' }} onChange={onFileInput} />
        </div>
      )}

      {file && !result && (
        <>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '0.6rem 0.85rem',
            background: 'var(--brand-tint)',
            border: '1px solid var(--brand-border)',
            borderRadius: 'var(--radius-sm)',
            marginBottom: '1rem',
          }}>
            <FileText size={15} style={{ color: 'var(--brand)' }} />
            <span style={{ fontSize: '0.84rem', color: 'var(--brand)', fontWeight: 600 }}>{file.name}</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginLeft: 'auto' }}>
              Showing first {preview.length} row(s)
            </span>
          </div>

          {preview.length > 0 && (
            <div className="data-table-wrap" style={{ marginBottom: '1rem' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    {headers.map(h => <th key={h}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {preview.map((row, i) => (
                    <tr key={i}>
                      {headers.map(h => (
                        <td key={h} style={{ maxWidth: '170px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {row[h]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <button onClick={handleImport} disabled={importing} className="btn btn-primary btn-block">
            <Upload size={15} />
            {importing ? 'Importing and queueing...' : 'Import and Schedule Contacts'}
          </button>
        </>
      )}

      {result && (
        <div>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            marginBottom: '1rem',
            padding: '0.85rem 1rem',
            borderRadius: 'var(--radius-md)',
            background: result.imported > 0 ? 'var(--brand-tint)' : 'var(--danger-tint)',
            border: `1px solid ${result.imported > 0 ? 'var(--brand-border)' : 'var(--danger-border)'}`,
          }}>
            {result.imported > 0
              ? <CheckCircle2 size={20} style={{ color: 'var(--brand)', flexShrink: 0 }} />
              : <AlertCircle size={20} style={{ color: 'var(--danger)', flexShrink: 0 }} />}
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.9rem', color: result.imported > 0 ? 'var(--brand)' : 'var(--danger)' }}>
                {result.imported > 0 ? `${result.imported} contact(s) scheduled in BullMQ.` : 'Import failed.'}
              </div>
              {result.skipped > 0 && (
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  {result.skipped} row(s) skipped due to missing or invalid fields.
                </div>
              )}
            </div>
          </div>

          {result.errors?.length > 0 && (
            <div style={{
              background: 'var(--danger-tint)',
              border: '1px solid var(--danger-border)',
              borderRadius: 'var(--radius-sm)',
              padding: '0.75rem',
              fontSize: '0.78rem',
              color: 'var(--danger)',
              maxHeight: '140px',
              overflowY: 'auto',
              marginBottom: '0.85rem',
            }}>
              {result.errors.map((e, i) => (
                <div key={i} style={{ marginBottom: '3px' }}>{e}</div>
              ))}
            </div>
          )}

          <button type="button" onClick={handleReset} className="btn btn-secondary btn-block">
            Import Another File
          </button>
        </div>
      )}

      <div style={{ marginTop: '1.25rem', borderTop: '1px solid var(--border-subtle)', paddingTop: '0.85rem' }}>
        <a
          href={`${API_BASE}/import/sample`}
          download="celebratemate-bulk-contacts.csv"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: 'var(--brand)', textDecoration: 'none', fontWeight: 600 }}
        >
          <Download size={14} /> Download sample CSV template
        </a>
      </div>
    </div>
  );
}
