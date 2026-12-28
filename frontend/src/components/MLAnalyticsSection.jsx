import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import api from '../api/axios';

const salesData = [
  { month: 'Jan', revenue: 4000, forecast: 4100 },
  { month: 'Feb', revenue: 3000, forecast: 3200 },
  { month: 'Mar', revenue: 5000, forecast: 4800 },
  { month: 'Apr', revenue: 8000, forecast: 7800 },
  { month: 'May', revenue: 9500, forecast: 9900 },
];

const customerSegments = [
  { name: 'VIP / High Value', value: 80, color: '#0F172A' },
  { name: 'Regular Customer', value: 90, color: '#38BDF8' },
  { name: 'At-Risk / Inactive', value: 30, color: '#94A3B8' },
];

const MLAnalyticsSection = () => {
  const [forecastResult, setForecastResult] = useState(null);
  const [segmentResult, setSegmentResult] = useState(null);
  const [modelMetrics, setModelMetrics] = useState(null);

  useEffect(() => {
    api
      .get('/ml/metrics')
      .then((res) => setModelMetrics(res.data))
      .catch(() => {});

    api
      .post('/ml/forecast', {
        day_of_week: 2,
        month: 11,
        is_weekend: 0,
        sales_lag_1: 1200,
        sales_lag_7: 1100,
        sales_lag_14: 1050,
        rolling_mean_7: 1150,
        rolling_std_7: 120,
      })
      .then((res) => setForecastResult(res.data))
      .catch(() => {});

    api
      .post('/ml/segment', {
        recency: 5,
        frequency: 12,
        monetary: 2500,
      })
      .then((res) => setSegmentResult(res.data))
      .catch(() => {});
  }, []);

  return (
    <div style={{ marginTop: '20px' }}>
      {(forecastResult || segmentResult) && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: '16px',
            marginBottom: '16px',
          }}
        >
          {forecastResult && (
            <div
              style={{
                backgroundColor: '#FFFFFF',
                padding: '14px 16px',
                borderRadius: '8px',
                border: '1px solid #E2E8F0',
              }}
            >
              <span style={{ fontSize: '11px', color: '#64748B' }}>
                Live ML Sales Forecast ({forecastResult.model_used})
              </span>
              <p style={{ margin: '4px 0 0', fontSize: '18px', fontWeight: 'bold', color: '#0F172A' }}>
                ₹{Number(forecastResult.predicted_sales || 0).toLocaleString('en-IN')}
              </p>
            </div>
          )}

          {segmentResult && (
            <div
              style={{
                backgroundColor: '#FFFFFF',
                padding: '14px 16px',
                borderRadius: '8px',
                border: '1px solid #E2E8F0',
              }}
            >
              <span style={{ fontSize: '11px', color: '#64748B' }}>
                Sample RFM Prediction (Cluster #{segmentResult.cluster_id})
              </span>
              <p style={{ margin: '4px 0 0', fontSize: '16px', fontWeight: 'bold', color: '#0284C7' }}>
                {segmentResult.segment_label}
              </p>
            </div>
          )}

          {modelMetrics && (
            <div
              style={{
                backgroundColor: '#FFFFFF',
                padding: '14px 16px',
                borderRadius: '8px',
                border: '1px solid #E2E8F0',
              }}
            >
              <span style={{ fontSize: '11px', color: '#64748B' }}>
                Evaluated ML Metrics ({modelMetrics.forecaster?.selected_model})
              </span>
              <p style={{ margin: '4px 0 0', fontSize: '12px', fontWeight: 'bold', color: '#0F172A' }}>
                LR RMSE: {Number(modelMetrics.forecaster?.linear_regression?.rmse || 0).toFixed(1)} •
                RF RMSE: {Number(modelMetrics.forecaster?.random_forest?.rmse || 0).toFixed(1)} •
                KMeans Silhouette: {Number(modelMetrics.segmentation?.silhouette_score || 0).toFixed(3)}
              </p>
            </div>
          )}
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '20px',
        }}
      >
        <div
          style={{
            backgroundColor: '#FFFFFF',
            padding: '16px',
            borderRadius: '8px',
            border: '1px solid #E2E8F0',
          }}
        >
          <h3 style={{ fontSize: '13px', fontWeight: 'bold', marginBottom: '16px' }}>
            Demand & Revenue Forecast (ML Model)
          </h3>

          <div style={{ width: '100%', height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={salesData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="month" style={{ fontSize: '10px' }} />
                <YAxis style={{ fontSize: '10px' }} />
                <Tooltip />
                <Line type="monotone" dataKey="revenue" stroke="#0F172A" strokeWidth={2} />
                <Line
                  type="monotone"
                  dataKey="forecast"
                  stroke="#38BDF8"
                  strokeDasharray="5 5"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div
          style={{
            backgroundColor: '#FFFFFF',
            padding: '16px',
            borderRadius: '8px',
            border: '1px solid #E2E8F0',
          }}
        >
          <h3 style={{ fontSize: '13px', fontWeight: 'bold', marginBottom: '16px' }}>
            RFM Customer Segmentation (K-Means)
          </h3>

          <div style={{ width: '100%', height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={customerSegments}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={70}
                  label
                >
                  {customerSegments.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MLAnalyticsSection;
