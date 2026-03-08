import { useEffect, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell,
} from "recharts";
import { api, InventoryEntry } from "../api/client";

const COLORS = ["#be123c", "#ea580c", "#ca8a04", "#16a34a", "#0284c7", "#7c3aed", "#db2777"];
const darkTooltip = { contentStyle: { backgroundColor: "#1f2937", border: "1px solid #374151", borderRadius: "8px", color: "#f3f4f6" }, labelStyle: { color: "#9ca3af" } };
const axisStyle = { fontSize: 12, fill: "#9ca3af" };

export default function ChartsPage() {
  const [entries, setEntries] = useState<InventoryEntry[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api.inventory.list().then(setEntries).catch(() => setError("Failed to load data"));
  }, []);

  if (error) return <p className="text-red-400 font-medium">{error}</p>;

  const sales = entries.filter(e => e.change_type === "sale");

  // Sales by sausage (pie)
  const salesBySausage = Object.values(
    sales.reduce<Record<string, { name: string; value: number }>>((acc, e) => {
      const key = e.sausage.name;
      acc[key] = acc[key] ?? { name: key, value: 0 };
      acc[key].value += e.quantity;
      return acc;
    }, {})
  );

  // Sales over time by day (bar)
  const salesByDay = Object.values(
    sales.reduce<Record<string, { date: string; quantity: number }>>((acc, e) => {
      const date = new Date(e.created_at).toLocaleDateString();
      acc[date] = acc[date] ?? { date, quantity: 0 };
      acc[date].quantity += e.quantity;
      return acc;
    }, {})
  ).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Sales per sausage over time (line chart)
  const sausageNames = [...new Set(sales.map(e => e.sausage.name))];
  const dayMap: Record<string, { date: string } & Record<string, number>> = {};
  for (const e of sales) {
    const date = new Date(e.created_at).toLocaleDateString();
    dayMap[date] = dayMap[date] ?? { date };
    dayMap[date][e.sausage.name] = (dayMap[date][e.sausage.name] ?? 0) + e.quantity;
  }
  const lineData = Object.values(dayMap).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  if (sales.length === 0) {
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

        {/* Total sales by day */}
        <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 p-6">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">Total Sales by Day</h2>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={salesByDay}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="date" tick={axisStyle} />
              <YAxis tick={axisStyle} />
              <Tooltip {...darkTooltip} />
              <Bar dataKey="quantity" fill="#be123c" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Sales per sausage over time */}
        {sausageNames.length > 1 && (
          <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 p-6">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">Sales per Sausage Over Time</h2>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={lineData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="date" tick={axisStyle} />
                <YAxis tick={axisStyle} />
                <Tooltip {...darkTooltip} />
                <Legend wrapperStyle={{ color: "#9ca3af" }} />
                {sausageNames.map((name, i) => (
                  <Line key={name} type="monotone" dataKey={name} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={{ r: 4 }} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Sales share by sausage */}
        <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 p-6">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">Sales Share by Sausage</h2>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={salesBySausage} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`} labelLine={{ stroke: "#6b7280" }}>
                {salesBySausage.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip {...darkTooltip} />
            </PieChart>
          </ResponsiveContainer>
        </div>

      </div>
    </div>
  );
}
