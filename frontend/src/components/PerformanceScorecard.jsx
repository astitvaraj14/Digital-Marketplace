import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import { Activity } from "lucide-react";

function scoreTheme(pct) {
  if (pct >= 75) {
    return {
      bar: "bg-emerald-600",
      text: "text-emerald-700",
      badge: "bg-emerald-100 text-emerald-800",
      fill: "#059669",
      status: "Excellent",
    };
  }
  if (pct >= 45) {
    return {
      bar: "bg-amber-500",
      text: "text-amber-700",
      badge: "bg-amber-100 text-amber-800",
      fill: "#D97706",
      status: "Good",
    };
  }
  return {
    bar: "bg-rose-600",
    text: "text-rose-700",
    badge: "bg-rose-100 text-rose-800",
    fill: "#DC2626",
    status: "Needs Attention",
  };
}

const PerformanceScorecard = ({
  title = "Performance Analysis (Out of 100%)",
  subtitle = "Live health scores calculated from products, orders, ratings, and support",
  metrics = [],
  categoryBreakdown = [],
}) => {
  const overall =
    metrics.length > 0
      ? Math.round(
          metrics.reduce((sum, m) => sum + Number(m.percentage || 0), 0) / metrics.length
        )
      : 0;

  const overallTheme = scoreTheme(overall);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      {/* Header + Overall 100% Score */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-900 text-amber-400">
            <Activity size={20} />
          </span>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">{title}</h2>
            <p className="text-xs text-slate-500">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="block text-[11px] font-semibold uppercase text-slate-400">
              Overall Score
            </span>
            <span className="text-2xl font-extrabold text-slate-900">
              {overall}% <span className="text-sm font-semibold text-slate-400">/ 100%</span>
            </span>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${overallTheme.badge}`}>
            {overallTheme.status}
          </span>
        </div>
      </div>

      {/* Overall Progress Bar */}
      <div className="mt-4">
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all duration-500 ${overallTheme.bar}`}
            style={{ width: `${overall}%` }}
          />
        </div>
      </div>

      {/* 4 Metric Cards Out of 100% */}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m) => {
          const theme = scoreTheme(m.percentage);
          return (
            <div
              key={m.label}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">{m.label}</span>
                <span className={`text-lg font-extrabold ${theme.text}`}>
                  {m.percentage}%
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full ${theme.bar}`}
                  style={{ width: `${m.percentage}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-slate-500">{m.detail}</p>
            </div>
          );
        })}
      </div>

      {/* Visual 0-100% Bar Chart + Category Breakdown */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 p-4 lg:col-span-7">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-600">
            Score Breakdown (0% – 100%)
          </h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value) => [`${value}%`, "Score"]} />
                <Bar dataKey="percentage" radius={[6, 6, 0, 0]}>
                  {metrics.map((entry, idx) => (
                    <Cell key={`bar-${idx}`} fill={scoreTheme(entry.percentage).fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-4 lg:col-span-5">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-600">
            Catalog Share by Category (100%)
          </h3>
          {categoryBreakdown.length === 0 ? (
            <p className="text-xs text-slate-500">No products available yet.</p>
          ) : (
            <div className="space-y-3">
              {categoryBreakdown.map((cat) => (
                <div key={cat.name}>
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>{cat.name}</span>
                    <span>
                      {cat.sharePct}% ({cat.count})
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${cat.sharePct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default PerformanceScorecard;
