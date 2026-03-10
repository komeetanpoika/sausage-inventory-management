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

export default function ChartsPage() {
  const [pieces, setPieces] = useState<SausagePiece[]>([]);
  const [error, setError] = useState("");
  const [selectedSausages, setSelectedSausages] = useState<Set<string>>(new Set());

  useEffect(() => {
    api.pieces.list().then(data => {
      setPieces(data);
      const names = [...new Set(data.filter(p => p.status === "sold").map(p => p.sausage.name))];
      setSelectedSausages(new Set(names.slice(0, 4)));
    }).catch(() => setError("Failed to load data"));
  }, []);

  if (error) return <p className="text-red-400 font-medium">{error}</p>;

  const sold = pieces.filter(p => p.status === "sold" && p.sold_at);
  const revenue = (p: SausagePiece) => p.sausage.price_per_unit;

  // Revenue by sausage (pie)
  const salesBySausage = Object.values(
    sold.reduce<Record<string, { name: string; value: number }>>((acc, p) => {
      const key = p.sausage.name;
      acc[key] = acc[key] ?? { name: key, value: 0 };
      acc[key].value = parseFloat((acc[key].value + revenue(p)).toFixed(2));
      return acc;
    }, {})
  );

  // Revenue by day (bar)
  const salesByDay = Object.values(
    sold.reduce<Record<string, { date: string; revenue: number }>>((acc, p) => {
      const date = toDay(p.sold_at!);
      acc[date] = acc[date] ?? { date, revenue: 0 };
      acc[date].revenue = parseFloat((acc[date].revenue + revenue(p)).toFixed(2));
      return acc;
    }, {})
  ).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Cumulative revenue over time
  const cumulativeRevenue = (() => {
    let running = 0;
    return salesByDay.map(d => {
      running = parseFloat((running + d.revenue).toFixed(2));
      return { date: d.date, cumulative: running };
    });
  })();

  // Stock value over time: pieces added at created_at (+price), sold at sold_at (-price)
  const stockValueData = (() => {
    type Event = { date: string; delta: number };
    const events: Event[] = [];
    for (const p of pieces) {
      events.push({ date: toDay(p.created_at), delta: p.sausage.price_per_unit });
      if (p.sold_at) events.push({ date: toDay(p.sold_at), delta: -p.sausage.price_per_unit });
    }
    events.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const dayMap: Record<string, number> = {};
    for (const e of events) dayMap[e.date] = (dayMap[e.date] ?? 0) + e.delta;
    let running = 0;
    return Object.entries(dayMap)
      .sort(([a], [b]) => new Date(a).getTime() - new Date(b).getTime())
      .map(([date, delta]) => ({ date, value: parseFloat((running = running + delta, Math.max(0, running)).toFixed(2)) }));
  })();

  // Sales per sausage over time (line chart)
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
    revenueByDayPerSausage[date][p.sausage.name] = parseFloat(((revenueByDayPerSausage[date][p.sausage.name] ?? 0) + revenue(p)).toFixed(2));
  }
  const lineData = Object.values(revenueByDayPerSausage).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  if (sold.length === 0) {
    return (
      <div>
        <h1 className="text-2xl font-bold text-gray-100 mb-6">Sales Charts</h1>
        <p className="text-gray-500">No sales data yet.</p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-100 mb-6">Sales Charts</h1>
      <div className="grid grid-cols-1 gap-6">

        {/* Total stock value over time */}
        <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 p-6">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">Total Stock Value Over Time</h2>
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

        {/* Daily revenue bar chart */}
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
              <Pie data={salesBySausage} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`} labelLine={{ stroke: "#6b7280" }}>
                {salesBySausage.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip {...darkTooltip} formatter={(v: number) => [`€${v.toFixed(2)}`, "Revenue"]} />
            </PieChart>
          </ResponsiveContainer>
        </div>

      </div>
    </div>
  );
}
