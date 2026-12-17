import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Lightbulb,
  Send,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { api } from '../api/client';

const SEVERITY_STYLE = {
  positive: {
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    icon: TrendingUp,
    iconBg: 'bg-emerald-100 text-emerald-700',
  },
  warning: {
    badge: 'bg-amber-50 text-amber-700 ring-amber-200',
    icon: AlertTriangle,
    iconBg: 'bg-amber-100 text-amber-700',
  },
  critical: {
    badge: 'bg-rose-50 text-rose-700 ring-rose-200',
    icon: AlertTriangle,
    iconBg: 'bg-rose-100 text-rose-700',
  },
  info: {
    badge: 'bg-sky-50 text-sky-700 ring-sky-200',
    icon: CheckCircle2,
    iconBg: 'bg-sky-100 text-sky-700',
  },
};

const QUICK_PROMPTS = [
  'Which department generates the highest revenue?',
  'What are the appointment cancellation trends?',
  'What is the average length of stay?',
  'How are patient age demographics distributed?',
];

export default function AiInsightsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [question, setQuestion] = useState('');
  const [qaList, setQaList] = useState([]);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getInsights()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to generate AI insights.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAsk = async (promptText) => {
    const q = (promptText ?? question).trim();
    if (q.length < 3) return;
    setAsking(true);
    try {
      const res = await api.askInsights(q);
      setQaList((prev) => [res, ...prev]);
      if (!promptText) setQuestion('');
    } catch (err) {
      setError(err.message || 'Could not process insight query.');
    } finally {
      setAsking(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
        {error}
      </div>
    );
  }

  const summary = data?.executive_summary;
  const insights = data?.insights || [];

  return (
    <div className="space-y-6">
      {/* Executive Performance Banner */}
      {summary && (
        <section className="rounded-2xl border border-teal-200/80 bg-gradient-to-br from-teal-50/90 via-white to-sky-50/80 p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-100/80 px-3 py-1 text-[11px] font-semibold text-teal-800">
                <Sparkles className="h-3.5 w-3.5" />
                {data.engine}
              </div>
              <h2 className="mt-3 text-lg font-bold text-slate-900">
                {summary.headline}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {summary.narrative}
              </p>
            </div>

            <button
              onClick={() => api.exportAnalyticsExcel({})}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-700"
            >
              <Download className="h-4 w-4" />
              Export Full Excel Report
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {summary.highlights.map((h) => (
              <div
                key={h.label}
                className="rounded-xl border border-slate-200/80 bg-white/90 px-4 py-3"
              >
                <div className="text-[11px] font-medium text-slate-500">{h.label}</div>
                <div className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                  {h.value}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Automated Statistical AI Insight Cards */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {insights.map((item) => {
          const style = SEVERITY_STYLE[item.severity] || SEVERITY_STYLE.info;
          const Icon = style.icon;
          return (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${style.iconBg}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        {item.category}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 tabular-nums ${style.badge}`}
                  >
                    {item.metric_badge}
                  </span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </div>

              <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                  <span className="inline-flex items-center gap-1.5 text-teal-700">
                    <Lightbulb className="h-3.5 w-3.5" />
                    Recommended Action
                  </span>
                  <span className="text-slate-400 tabular-nums">
                    {item.confidence}% confidence
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{item.recommendation}</p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Interactive Hospital AI Q&A */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-teal-600" />
          <h3 className="text-sm font-bold text-slate-900">
            Ask MedPulse Data Analyst
          </h3>
        </div>
        <p className="mt-0.5 text-xs text-slate-500">
          Query live hospital metrics using natural language — computed directly from MySQL/SQLite via Pandas.
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => handleAsk(q)}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-700 hover:border-teal-300 hover:bg-teal-50/50 hover:text-teal-800"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk();
          }}
          className="mt-4 flex gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about revenue, departments, length of stay, or cancellations..."
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs text-slate-900 focus:border-teal-500 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={asking}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            {asking ? 'Analyzing...' : 'Analyze'}
          </button>
        </form>

        {qaList.length > 0 && (
          <div className="mt-4 space-y-2.5">
            {qaList.map((entry, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs"
              >
                <div className="font-semibold text-slate-800">Q: {entry.question}</div>
                <div className="mt-1 text-slate-600">{entry.answer}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
