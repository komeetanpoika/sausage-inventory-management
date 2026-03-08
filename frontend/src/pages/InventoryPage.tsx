import { useEffect, useState } from "react";
import { api, InventoryEntry, Sausage } from "../api/client";
import { inputCls } from "../styles";

export default function InventoryPage() {
  const [entries, setEntries] = useState<InventoryEntry[]>([]);
  const [sausages, setSausages] = useState<Sausage[]>([]);
  const [form, setForm] = useState({ sausage_id: "", quantity: "", change_type: "restock", note: "" });
  const [error, setError] = useState("");

  const load = () => {
    api.inventory.list().then(setEntries).catch(() => setError("Failed to load entries"));
    api.sausages.list().then(setSausages);
  };

  useEffect(() => { load(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.inventory.addEntry({
      sausage_id: parseInt(form.sausage_id),
      quantity: parseFloat(form.quantity),
      change_type: form.change_type as "restock" | "sale",
      note: form.note,
    });
    setForm({ sausage_id: "", quantity: "", change_type: "restock", note: "" });
    load();
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-100 mb-6">Inventory Log</h1>
      {error && <p className="text-red-400 font-medium mb-4">{error}</p>}

      <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 p-5 mb-6">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">Add Entry</h2>
        <form onSubmit={handleSubmit} className="flex flex-wrap gap-3 items-end">
          <select required value={form.sausage_id} onChange={e => setForm(f => ({ ...f, sausage_id: e.target.value }))} className={inputCls}>
            <option value="">Select sausage</option>
            {sausages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select value={form.change_type} onChange={e => setForm(f => ({ ...f, change_type: e.target.value }))} className={inputCls}>
            <option value="restock">Restock</option>
            <option value="sale">Sale</option>
          </select>
          <input required type="number" step="0.01" placeholder="Quantity" value={form.quantity} onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))} className={`${inputCls} w-28`} />
          <input placeholder="Note" value={form.note} onChange={e => setForm(f => ({ ...f, note: e.target.value }))} className={inputCls} />
          <button type="submit" className="bg-rose-700 hover:bg-rose-800 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
            + Add Entry
          </button>
        </form>
      </div>

      <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-blue-950 border-b border-blue-800">
            <tr>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Date</th>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Sausage</th>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Type</th>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Quantity</th>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-blue-800">
            {entries.map(e => (
              <tr key={e.id} className="hover:bg-blue-800 transition-colors">
                <td className="px-6 py-4 text-gray-500 whitespace-nowrap">{new Date(e.created_at).toLocaleString()}</td>
                <td className="px-6 py-4 font-medium text-gray-100">{e.sausage.name}</td>
                <td className="px-6 py-4">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                    e.change_type === "restock"
                      ? "bg-green-900 text-green-300"
                      : "bg-orange-900 text-orange-300"
                  }`}>
                    {e.change_type}
                  </span>
                </td>
                <td className="px-6 py-4 text-gray-300">{e.quantity} {e.sausage.unit}</td>
                <td className="px-6 py-4 text-gray-500">{e.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {entries.length === 0 && (
          <p className="text-center text-gray-500 py-10">No entries yet.</p>
        )}
      </div>
    </div>
  );
}
