import { useEffect, useState } from "react";
import { api, SausagePiece, Sausage } from "../api/client";
import { inputCls } from "../styles";

export default function InventoryPage() {
  const [pieces, setPieces] = useState<SausagePiece[]>([]);
  const [sausages, setSausages] = useState<Sausage[]>([]);
  const [form, setForm] = useState({ sausage_id: "", production_date: "", expiration_date: "", quantity: "1" });
  const [error, setError] = useState("");

  const load = () => {
    api.pieces.list().then(setPieces).catch(() => setError("Failed to load pieces"));
    api.sausages.list().then(setSausages);
  };

  useEffect(() => { load(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.pieces.add({
      sausage_id: parseInt(form.sausage_id),
      production_date: form.production_date,
      expiration_date: form.expiration_date,
      quantity: parseInt(form.quantity) || 1,
    });
    setForm({ sausage_id: "", production_date: "", expiration_date: "", quantity: "1" });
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

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-100 mb-6">Pieces</h1>
      {error && <p className="text-red-400 font-medium mb-4">{error}</p>}

      <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 p-5 mb-6">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">Add Piece</h2>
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
            <label className="text-xs text-gray-400">Quantity</label>
            <input required type="number" min="1" step="1" value={form.quantity} onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))} className={`${inputCls} w-24`} />
          </div>
          <button type="submit" className="bg-rose-700 hover:bg-rose-800 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
            + Add Piece
          </button>
        </form>
      </div>

      <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-blue-950 border-b border-blue-800">
            <tr>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Sausage</th>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Produced</th>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Expires</th>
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
                <td className="px-6 py-4">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                    p.status === "in_stock" ? "bg-green-900 text-green-300" : "bg-gray-800 text-gray-400"
                  }`}>
                    {p.status === "in_stock" ? "In stock" : "Sold"}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  {p.status === "in_stock" && (
                    <button onClick={() => handleDelete(p.id)} className="text-xs text-red-400 hover:text-red-300 hover:underline transition-colors">
                      Remove
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {pieces.length === 0 && (
          <p className="text-center text-gray-500 py-10">No pieces yet.</p>
        )}
      </div>
    </div>
  );
}
