import React, { useEffect, useState } from 'react';
import { UploadCloud, RefreshCw } from 'lucide-react';
import api from '../api/axios';

const ETLDashboard = () => {
  const [status, setStatus] = useState('Idle');
  const [qualityScore, setQualityScore] = useState(null);
  const [lastMetrics, setLastMetrics] = useState(null);
  const [kpis, setKpis] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const loadKpis = async () => {
    try {
      const res = await api.get('/etl-bi/dashboard-kpis');
      if (res.data?.data?.kpis) {
        setKpis(res.data.data.kpis);
      }
    } catch {
      // Optional when MONGO_URI / orders aren't seeded yet
    }
  };

  useEffect(() => {
    loadKpis();
  }, []);

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    setUploading(true);
    setError('');
    setStatus('Ingesting & Cleaning Data...');

    try {
      const res = await api.post('/etl-bi/trigger-import', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      const metrics = res.data?.metrics;
      setLastMetrics(metrics || null);
      if (metrics && metrics.total_records > 0) {
        const pct = ((metrics.valid_records / metrics.total_records) * 100).toFixed(1);
        setQualityScore(pct);
      }
      setStatus(
        metrics
          ? `Completed: ${metrics.upserted_records} upserted, ${metrics.rejected_records} rejected`
          : 'Ingestion Complete. Quality verified.'
      );
      loadKpis();
    } catch (err) {
      const detail = err.response?.data?.detail || err.message || 'ETL upload failed';
      setStatus('Upload Failed');
      setError(detail);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      style={{
        backgroundColor: '#FFFFFF',
        border: '1px solid #E2E8F0',
        borderRadius: '8px',
        padding: '20px',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '16px',
        }}
      >
        <h3 style={{ fontSize: '14px', margin: 0, fontWeight: 'bold' }}>
          ETL Pipeline Control & Data Health
        </h3>

        <button
          type="button"
          onClick={loadKpis}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '11px',
            padding: '5px 10px',
            borderRadius: '6px',
            border: '1px solid #CBD5E1',
            background: '#F8FAFC',
            cursor: 'pointer',
          }}
        >
          <RefreshCw size={12} />
          Refresh BI KPIs
        </button>
      </div>

      {/* Pipeline Information */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '16px',
          marginBottom: '20px',
        }}
      >
        <div style={{ background: '#F8FAFC', padding: '12px', borderRadius: '6px' }}>
          <span style={{ fontSize: '11px', color: '#64748B' }}>Pipeline Status</span>
          <p style={{ margin: '4px 0 0', fontWeight: 'bold', fontSize: '12px' }}>
            {status}
          </p>
        </div>

        <div style={{ background: '#F8FAFC', padding: '12px', borderRadius: '6px' }}>
          <span style={{ fontSize: '11px', color: '#64748B' }}>Data Quality Score</span>
          <p
            style={{
              margin: '4px 0 0',
              fontWeight: 'bold',
              fontSize: '12px',
              color: '#166534',
            }}
          >
            {qualityScore !== null ? `${qualityScore}%` : 'Ready'}
          </p>
        </div>

        <div style={{ background: '#F8FAFC', padding: '12px', borderRadius: '6px' }}>
          <span style={{ fontSize: '11px', color: '#64748B' }}>BI Catalog & Low Stock</span>
          <p style={{ margin: '4px 0 0', fontWeight: 'bold', fontSize: '12px' }}>
            {kpis
              ? `${kpis.total_catalog_items} items (${kpis.low_stock_alerts} low stock)`
              : 'Live Sync Ready'}
          </p>
        </div>
      </div>

      {error && (
        <p style={{ color: '#DC2626', fontSize: '12px', marginBottom: '12px' }}>
          {error}
        </p>
      )}

      {lastMetrics && (
        <p style={{ color: '#0369A1', fontSize: '12px', marginBottom: '12px' }}>
          Run {lastMetrics.run_id?.slice(0, 8)}: {lastMetrics.total_records} rows →{' '}
          {lastMetrics.records_after_deduplication} deduplicated →{' '}
          {lastMetrics.valid_records} valid ({lastMetrics.upserted_records} upserted)
        </p>
      )}

      {/* File Upload Section */}
      <div
        style={{
          border: '2px dashed #CBD5E1',
          padding: '24px',
          borderRadius: '6px',
          textAlign: 'center',
        }}
      >
        <UploadCloud size={28} color="#64748B" style={{ margin: '0 auto 8px' }} />

        <p style={{ margin: '0 0 8px', fontSize: '12px' }}>
          Upload raw CSV or XLSX catalog to trigger automated Pandas ETL cleaning
        </p>

        <input
          type="file"
          accept=".csv,.xlsx"
          onChange={handleFileUpload}
          disabled={uploading}
          style={{ fontSize: '11px' }}
        />

        {uploading && (
          <p style={{ fontSize: '12px', color: '#64748B', marginTop: '8px' }}>
            Uploading file, please wait...
          </p>
        )}
      </div>
    </div>
  );
};

export default ETLDashboard;
