import { useEffect, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, AreaChart, Area,
} from "recharts";
import { api, SausagePiece } from "../api/client";

const COLORS = ["#be123c", "#ea580c", "#ca8a04", "#16a34a", "#0284c7", "#7c3aed", "#db2777"];
const darkTooltip = { contentStyle: { backgroundColor: "#1f2937", border: "1px solid #374151", borderRadius: "8px", color: "#f3f4f6" }, labelStyle: { color: "#9ca3af" } };
const axisStyle = { fontSize: 12, fill: "#9ca3af" };

const toDay = (iso: string) => new Date(iso).toLocaleDateString();

type ViewMode = "month" | "week";

function getMondayOf(d: Date): Date {
  const day = d.getDay(); // 0=Sun
  const monday = new Date(d);
  monday.setDate(d.getDate() - ((day + 6) % 7));
  monday.setHours(0, 0, 0, 0);
  return monday;
}

function periodBounds(mode: ViewMode, start: Date): { from: Date; to: Date; label: string } {
  if (mode === "month") {
    const from = new Date(start.getFullYear(), start.getMonth(), 1);
    const to   = new Date(start.getFullYear(), start.getMonth() + 1, 0, 23, 59, 59);
    const label = from.toLocaleString("default", { month: "long", year: "numeric" });
    return { from, to, label };
  } else {
    const from = getMondayOf(start);
    const to   = new Date(from.getTime() + 6 * 86400000 + 86399999);
    const fmt = (d: Date) => d.toLocaleDateString("default", { month: "short", day: "numeric" });
    const label = `${fmt(from)} – ${fmt(to)}, ${from.getFullYear()}`;
    return { from, to, label };
  }
}

function movePeriod(mode: ViewMode, start: Date, dir: -1 | 1): Date {
  if (mode === "month") {
    return new Date(start.getFullYear(), start.getMonth() + dir, 1);
  } else {
    return new Date(start.getTime() + dir * 7 * 86400000);
  }
}

export default function ChartsPage() {
  const [pieces, setPieces] = useState<SausagePiece[]>([]);
  const [error, setError] = useState("");
  const [selectedSausages, setSelectedSausages] = useState<Set<string>>(new Set());
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [periodStart, setPeriodStart] = useState<Date>(() => new Date(2026, 2, 1)); // March 2026

  useEffect(() => {
    api.pieces.list().then(data => {
      setPieces(data);
      const names = [...new Set(data.filter(p => p.status === "sold").map(p => p.sausage.name))];
      setSelectedSausages(new Set(names.slice(0, 4)));
    }).catch((err) => { console.error(err); setError("Failed to load data"); });
  }, []);

  if (error) return <p className="text-red-400 font-medium">{error}</p>;

  const { from, to, label } = periodBounds(viewMode, periodStart);

  const inPeriod = (dateStr: string) => {
    const d = new Date(dateStr);
    return d >= from && d <= to;
  };

  const handleModeChange = (mode: ViewMode) => {
    setViewMode(mode);
    // Normalize: switch to week → use Monday of current period start
    if (mode === "week") setPeriodStart(getMondayOf(periodStart));
    else setPeriodStart(new Date(periodStart.getFullYear(), periodStart.getMonth(), 1));
  };

  const revenue    = (p: SausagePiece) => (p.weight_grams / 1000) * p.sausage.sales_price;
  const wasteValue = (p: SausagePiece) => (p.weight_grams / 1000) * p.sausage.ordering_price;

  const sold      = pieces.filter(p => p.status === "sold"      && p.sold_at        && inPeriod(p.sold_at));
  const discarded = pieces.filter(p => p.status === "discarded" && inPeriod(p.expiration_date));

  // Revenue by sausage (pie)
  const salesBySausage = Object.values(
    sold.reduce<Record<string, { name: string; value: number }>>((acc, p) => {
      acc[p.sausage.name] = acc[p.sausage.name] ?? { name: p.sausage.name, value: 0 };
      acc[p.sausage.name].value = parseFloat((acc[p.sausage.name].value + revenue(p)).toFixed(2));
      return acc;
    }, {})
  );

  // Revenue by day
  const salesByDay = Object.values(
    sold.reduce<Record<string, { date: string; revenue: number }>>((acc, p) => {
      const date = toDay(p.sold_at!);
      acc[date] = acc[date] ?? { date, revenue: 0 };
      acc[date].revenue = parseFloat((acc[date].revenue + revenue(p)).toFixed(2));
      return acc;
    }, {})
  ).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Cumulative revenue (within period, starting from 0)
  const cumulativeRevenue = (() => {
    let running = 0;
    return salesByDay.map(d => {
      running = parseFloat((running + d.revenue).toFixed(2));
      return { date: d.date, cumulative: running };
    });
  })();

  // Waste by day
  const wasteByDay = Object.values(
    discarded.reduce<Record<string, { date: string; waste: number }>>((acc, p) => {
      const date = toDay(p.expiration_date);
      acc[date] = acc[date] ?? { date, waste: 0 };
      acc[date].waste = parseFloat((acc[date].waste + wasteValue(p)).toFixed(2));
      return acc;
    }, {})
  ).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Daily profit
  const allDates = [...new Set([...salesByDay.map(d => d.date), ...wasteByDay.map(d => d.date)])]
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());

  const profitByDay = allDates.map(date => {
    const rev   = salesByDay.find(d => d.date === date)?.revenue ?? 0;
    const waste = wasteByDay.find(d => d.date === date)?.waste   ?? 0;
    return { date, profit: parseFloat((rev - waste).toFixed(2)), revenue: rev, waste };
  });

  // Cumulative profit (within period, starting from 0)
  const cumulativeProfit = (() => {
    let running = 0;
    return profitByDay.map(d => {
      running = parseFloat((running + d.profit).toFixed(2));
      return { date: d.date, profit: running };
    });
  })();

  const totalRevenue = salesByDay.reduce((s, d) => s + d.revenue, 0);
  const totalWaste   = wasteByDay.reduce((s, d) => s + d.waste, 0);
  const totalProfit  = totalRevenue - totalWaste;

  // Stock value — all-time running total, filtered to display within period
  const stockValueData = (() => {
    type Event = { date: string; delta: number };
    const events: Event[] = [];
    for (const p of pieces) {
      const pieceValue = (p.weight_grams / 1000) * p.sausage.sales_price;
      events.push({ date: toDay(p.created_at), delta: pieceValue });
      if (p.sold_at) events.push({ date: toDay(p.sold_at), delta: -pieceValue });
      else            events.push({ date: toDay(p.expiration_date), delta: -pieceValue });
    }
    events.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const dayMap: Record<string, number> = {};
    for (const e of events) dayMap[e.date] = (dayMap[e.date] ?? 0) + e.delta;
    let running = 0;
    return Object.entries(dayMap)
      .sort(([a], [b]) => new Date(a).getTime() - new Date(b).getTime())
      .map(([date, delta]) => ({ date, value: parseFloat((running = running + delta, Math.max(0, running)).toFixed(2)) }))
      .filter(d => inPeriod(d.date));
  })();

  // Revenue per sausage over time (line chart)
  const sausageNames = [...new Set(sold.map(p => p.sausage.name))].sort();
  const visibleSausages = sausageNames.filter(n => selectedSausages.has(n));

  const toggleSausage = (name: string) => {
    setSelectedSausages(prev => {
      const next = new Set(prev);
      next.has(name) ? next.delete(name) : next.add(name);
      return next;
    });
  };

  const revenueByDayPerSausage: Record<string, { date: string } & Record<string, number>> = {};
  for (const p of sold) {
    const date = toDay(p.sold_at!);
    revenueByDayPerSausage[date] = revenueByDayPerSausage[date] ?? { date };
    revenueByDayPerSausage[date][p.sausage.name] = parseFloat(
      ((revenueByDayPerSausage[date][p.sausage.name] ?? 0) + revenue(p)).toFixed(2)
    );
  }
  const lineData = Object.values(revenueByDayPerSausage)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const noData = sold.length === 0 && discarded.length === 0;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold text-gray-100">Sales Charts</h1>

        {/* Period controls */}
        <div className="flex items-center gap-3">
          {/* Mode toggle */}
          <div className="flex rounded-lg overflow-hidden border border-blue-700">
            {(["month", "week"] as ViewMode[]).map(m => (
              <button
                key={m}
                onClick={() => handleModeChange(m)}
                className={`px-4 py-1.5 text-sm font-medium transition-colors capitalize ${
                  viewMode === m
                    ? "bg-rose-700 text-white"
                    : "bg-blue-900 text-gray-400 hover:text-gray-200"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {/* Prev / label / Next */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPeriodStart(movePeriod(viewMode, periodStart, -1))}
              className="p-1.5 rounded-lg bg-blue-900 border border-blue-700 text-gray-300 hover:text-white hover:bg-blue-800 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <span className="px-3 py-1.5 text-sm font-medium text-gray-200 bg-blue-900 border border-blue-700 rounded-lg min-w-[160px] text-center">
              {label}
            </span>
            <button
              onClick={() => setPeriodStart(movePeriod(viewMode, periodStart, 1))}
              className="p-1.5 rounded-lg bg-blue-900 border border-blue-700 text-gray-300 hover:text-white hover:bg-blue-800 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {noData ? (
        <p className="text-gray-500">No data for this period.</p>
      ) : (
        <div className="grid grid-cols-1 gap-6">

          {/* Total stock value over time */}
          <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 p-6">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">Total Stock Value</h2>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={stockValueData}>
                <defs>
                  <linearGradient id="valueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="date" tick={axisStyle} />
                <YAxis tick={axisStyle} tickFormatter={v => `€${v}`} />
                <Tooltip {...darkTooltip} formatter={(v: number) => [`€${v.toFixed(2)}`, "Stock value"]} />
                <Area type="monotone" dataKey="value" stroke="#0284c7" strokeWidth={2} fill="url(#valueGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Daily revenue */}
          <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 p-6">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">Daily Revenue</h2>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={salesByDay}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="date" tick={axisStyle} />
                <YAxis tick={axisStyle} tickFormatter={v => `€${v}`} />
                <Tooltip {...darkTooltip} formatter={(v: number) => [`€${v.toFixed(2)}`, "Revenue"]} />
                <Bar dataKey="revenue" fill="#be123c" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Cumulative revenue */}
          <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 p-6">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">Cumulative Revenue</h2>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={cumulativeRevenue}>
                <defs>
                  <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#be123c" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#be123c" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="date" tick={axisStyle} />
                <YAxis tick={axisStyle} tickFormatter={v => `€${v}`} />
                <Tooltip {...darkTooltip} formatter={(v: number) => [`€${v.toFixed(2)}`, "Cumulative revenue"]} />
                <Area type="monotone" dataKey="cumulative" stroke="#be123c" strokeWidth={2} fill="url(#revenueGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Profit summary stats */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-blue-900 border border-blue-800 rounded-xl p-5">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Total Revenue</p>
              <p className="text-2xl font-bold text-green-400">€{totalRevenue.toFixed(2)}</p>
            </div>
            <div className="bg-blue-900 border border-blue-800 rounded-xl p-5">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Waste (Expired)</p>
              <p className="text-2xl font-bold text-red-400">−€{totalWaste.toFixed(2)}</p>
            </div>
            <div className="bg-blue-900 border border-blue-800 rounded-xl p-5">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Net Profit</p>
              <p className={`text-2xl font-bold ${totalProfit >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                €{totalProfit.toFixed(2)}
              </p>
            </div>
          </div>

          {/* Daily profit */}
          <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 p-6">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">Daily Profit (Revenue − Waste)</h2>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={profitByDay}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="date" tick={axisStyle} />
                <YAxis tick={axisStyle} tickFormatter={v => `€${v}`} />
                <Tooltip
                  {...darkTooltip}
                  formatter={(v: any, name: any) => [`€${Number(v).toFixed(2)}`, name === "profit" ? "Profit" : name === "revenue" ? "Revenue" : "Waste"]}
                />
                <Legend wrapperStyle={{ color: "#9ca3af" }} />
                <Bar dataKey="revenue" name="revenue" fill="#16a34a" radius={[4, 4, 0, 0]} opacity={0.6} />
                <Bar dataKey="waste"   name="waste"   fill="#dc2626" radius={[4, 4, 0, 0]} opacity={0.8} />
                <Bar dataKey="profit"  name="profit"  fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Cumulative total profit */}
          <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 p-6">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">Total Profit Over Time</h2>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={cumulativeProfit}>
                <defs>
                  <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="date" tick={axisStyle} />
                <YAxis tick={axisStyle} tickFormatter={v => `€${v}`} />
                <Tooltip {...darkTooltip} formatter={(v: any) => [`€${Number(v).toFixed(2)}`, "Net profit"]} />
                <Area type="monotone" dataKey="profit" stroke="#10b981" strokeWidth={2} fill="url(#profitGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Revenue per sausage over time */}
          {sausageNames.length > 1 && (
            <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 p-6">
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">Revenue per Sausage Over Time</h2>
              <div className="flex flex-wrap gap-2 mb-4">
                {sausageNames.map((name, i) => {
                  const active = selectedSausages.has(name);
                  const color = COLORS[i % COLORS.length];
                  return (
                    <button
                      key={name}
                      onClick={() => toggleSausage(name)}
                      className={`px-3 py-1 rounded-full text-xs font-medium border transition-opacity ${active ? "opacity-100" : "opacity-40"}`}
                      style={{ borderColor: color, color: active ? "#f3f4f6" : color, backgroundColor: active ? color + "33" : "transparent" }}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={lineData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey="date" tick={axisStyle} />
                  <YAxis tick={axisStyle} tickFormatter={v => `€${v}`} />
                  <Tooltip {...darkTooltip} formatter={(v: number, name: string) => [`€${v.toFixed(2)}`, name]} />
                  <Legend wrapperStyle={{ color: "#9ca3af" }} />
                  {visibleSausages.map(name => (
                    <Line key={name} type="monotone" dataKey={name} stroke={COLORS[sausageNames.indexOf(name) % COLORS.length]} strokeWidth={2} dot={false} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Revenue share by sausage (pie) */}
          <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 p-6">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">Revenue Share by Sausage</h2>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={salesBySausage} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label={({ name, percent }) => `${name} (${((percent ?? 0) * 100).toFixed(0)}%)`} labelLine={{ stroke: "#6b7280" }}>
                  {salesBySausage.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip {...darkTooltip} formatter={(v: number) => [`€${v.toFixed(2)}`, "Revenue"]} />
              </PieChart>
            </ResponsiveContainer>
          </div>

        </div>
      )}
    </div>
  );
}
