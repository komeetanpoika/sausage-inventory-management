import { useEffect, useState } from "react";
import { api, SausagePiece, Sausage, StockLevel } from "../api/client";
import { inputCls } from "../styles";

export default function InventoryPage() {
  const [pieces, setPieces] = useState<SausagePiece[]>([]);
  const [sausages, setSausages] = useState<Sausage[]>([]);
  const [stock, setStock] = useState<StockLevel[]>([]);
  const [form, setForm] = useState({ sausage_id: "", production_date: "", expiration_date: "", delivery_date: "", weight_grams: "1000", quantity: "1" });
  const [error, setError] = useState("");

  const load = () => {
    api.pieces.list().then(setPieces).catch((err) => { console.error(err); setError("Failed to load pieces"); });
    api.sausages.list().then(setSausages);
    api.inventory.stock().then(setStock).catch((err) => { console.error(err); setError("Failed to load stock"); });
  };

  useEffect(() => { load(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.pieces.add({
      sausage_id: parseInt(form.sausage_id),
      production_date: form.production_date,
      expiration_date: form.expiration_date,
      delivery_date: form.delivery_date || undefined,
      weight_grams: parseFloat(form.weight_grams) || 100,
      quantity: parseInt(form.quantity) || 1,
    });
    setForm({ sausage_id: "", production_date: "", expiration_date: "", delivery_date: "", weight_grams: "100", quantity: "1" });
    load();
  };

  const handleDelete = async (id: number) => {
    await api.pieces.delete(id);
    load();
  };

  const expiryClass = (date: string) => {
    const days = (new Date(date).getTime() - Date.now()) / 86400000;
    if (days < 0) return "text-red-400 font-semibold";
    if (days < 7) return "text-orange-400 font-semibold";
    return "text-gray-300";
  };

  const rows = stock.map(({ sausage, weight_grams }) => ({
    sausage,
    weight_grams,
    value: (weight_grams / 1000) * sausage.sales_price,
  })).sort((a, b) => b.value - a.value);

  const { total, totalWeight, inStock } = rows.reduce(
    (acc, r) => ({
      total: acc.total + r.value,
      totalWeight: acc.totalWeight + r.weight_grams,
      inStock: acc.inStock + (r.weight_grams > 0 ? 1 : 0),
    }),
    { total: 0, totalWeight: 0, inStock: 0 }
  );

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-gray-100">Inventory</h1>
      {error && <p className="text-red-400 font-medium">{error}</p>}

      {/* Restock form */}
      <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 p-5">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">Restock</h2>
        <form onSubmit={handleSubmit} className="flex flex-wrap gap-3 items-end">
          <select required value={form.sausage_id} onChange={e => setForm(f => ({ ...f, sausage_id: e.target.value }))} className={inputCls}>
            <option value="">Select sausage</option>
            {sausages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-400">Production date</label>
            <input required type="date" value={form.production_date} onChange={e => setForm(f => ({ ...f, production_date: e.target.value }))} className={inputCls} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-400">Expiration date</label>
            <input required type="date" value={form.expiration_date} onChange={e => setForm(f => ({ ...f, expiration_date: e.target.value }))} className={inputCls} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-400">Delivery date <span className="text-gray-500">(optional)</span></label>
            <input type="date" value={form.delivery_date} onChange={e => setForm(f => ({ ...f, delivery_date: e.target.value }))} className={inputCls} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-400">Weight (g)</label>
            <input required type="number" min="1" step="1" value={form.weight_grams} onChange={e => setForm(f => ({ ...f, weight_grams: e.target.value }))} className={`${inputCls} w-24`} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-400">Quantity</label>
            <input required type="number" min="1" step="1" value={form.quantity} onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))} className={`${inputCls} w-24`} />
          </div>
          <button type="submit" className="bg-rose-700 hover:bg-rose-800 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
            + Add Stock
          </button>
        </form>
      </div>

      {/* Value summary */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-blue-900 border border-blue-800 rounded-xl p-5">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Total Value</p>
          <p className="text-3xl font-bold text-green-400">€{total.toFixed(2)}</p>
        </div>
        <div className="bg-blue-900 border border-blue-800 rounded-xl p-5">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Total Stock</p>
          <p className="text-3xl font-bold text-gray-100">{totalWeight} <span className="text-base text-gray-400">g</span></p>
        </div>
        <div className="bg-blue-900 border border-blue-800 rounded-xl p-5">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Products in Stock</p>
          <p className="text-3xl font-bold text-gray-100">{inStock} <span className="text-base text-gray-400">/ {rows.length}</span></p>
        </div>
      </div>

      {/* Value table */}
      <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 overflow-hidden">
        <div className="bg-blue-950 px-6 py-3 border-b border-blue-800">
          <span className="text-sm font-semibold text-gray-400 uppercase tracking-wide">Inventory Value</span>
        </div>
        <table className="w-full text-sm">
          <thead className="border-b border-blue-800">
            <tr>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Sausage</th>
              <th className="text-right px-6 py-3 font-semibold text-gray-400">Weight (g)</th>
              <th className="text-right px-6 py-3 font-semibold text-gray-400">Sales price / kg</th>
              <th className="text-right px-6 py-3 font-semibold text-gray-400">Value</th>
              <th className="text-right px-6 py-3 font-semibold text-gray-400">Share</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-blue-800">
            {rows.map(({ sausage, weight_grams, value }) => (
              <tr key={sausage.id} className="hover:bg-blue-800 transition-colors">
                <td className="px-6 py-4 font-medium text-gray-100">{sausage.name}</td>
                <td className={`px-6 py-4 text-right font-semibold ${weight_grams <= 0 ? "text-red-400" : "text-gray-300"}`}>{weight_grams}g</td>
                <td className="px-6 py-4 text-right text-gray-400">€{sausage.sales_price.toFixed(2)}</td>
                <td className="px-6 py-4 text-right font-semibold text-green-400">€{value.toFixed(2)}</td>
                <td className="px-6 py-4 text-right">
                  {(() => {
                    const pct = total > 0 ? (value / total) * 100 : 0;
                    return (
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-20 bg-blue-950 rounded-full h-1.5">
                          <div className="bg-green-500 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-gray-400 text-xs w-10 text-right">{pct.toFixed(1)}%</span>
                      </div>
                    );
                  })()}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-blue-950 border-t border-blue-800">
            <tr>
              <td className="px-6 py-4 font-bold text-gray-100">Total</td>
              <td className="px-6 py-4 text-right font-semibold text-gray-300">{totalWeight}g</td>
              <td className="px-6 py-4" />
              <td className="px-6 py-4 text-right font-bold text-green-400 text-base">€{total.toFixed(2)}</td>
              <td className="px-6 py-4" />
            </tr>
          </tfoot>
        </table>
        {rows.length === 0 && <p className="text-center text-gray-500 py-10">No stock data available.</p>}
      </div>

      {/* Pieces log */}
      <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 overflow-hidden">
        <div className="bg-blue-950 px-6 py-3 border-b border-blue-800">
          <span className="text-sm font-semibold text-gray-400 uppercase tracking-wide">Pieces Log</span>
        </div>
        <table className="w-full text-sm">
          <thead className="border-b border-blue-800">
            <tr>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Sausage</th>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Produced</th>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Expires</th>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Weight</th>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Status</th>
              <th className="px-6 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-blue-800">
            {pieces.map(p => (
              <tr key={p.id} className="hover:bg-blue-800 transition-colors">
                <td className="px-6 py-4 font-medium text-gray-100">{p.sausage.name}</td>
                <td className="px-6 py-4 text-gray-400">{p.production_date}</td>
                <td className={`px-6 py-4 ${expiryClass(p.expiration_date)}`}>{p.expiration_date}</td>
                <td className="px-6 py-4 text-gray-400">{p.weight_grams}g</td>
                <td className="px-6 py-4">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                    p.status === "in_stock" ? "bg-green-900 text-green-300"
                    : p.status === "pending" ? "bg-yellow-900 text-yellow-300"
                    : "bg-gray-800 text-gray-400"
                  }`}>
                    {p.status === "in_stock" ? "In stock" : p.status === "pending" ? `Pending · ${p.delivery_date}` : "Sold"}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  {(p.status === "in_stock" || p.status === "pending") && (
                    <button onClick={() => handleDelete(p.id)} className="text-xs text-red-400 hover:text-red-300 hover:underline transition-colors">
                      Remove
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {pieces.length === 0 && <p className="text-center text-gray-500 py-10">No pieces yet.</p>}
      </div>
    </div>
  );
}
