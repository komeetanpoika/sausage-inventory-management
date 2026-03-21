import { useEffect, useState, Fragment, useRef } from "react";
import { api, Sausage } from "../api/client";
import { inputCls } from "../styles";

const CATEGORIES = ["Sausages for Frying", "Air Dried Sausages", "Sliced Cold Cuts", "Other"];

const emptyForm = {
  name: "", description: "", sales_price: "", ordering_price: "", category: "",
};

export default function SausagesPage() {
  const [sausages, setSausages] = useState<Sausage[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadTargetId = useRef<number | null>(null);

  const load = () => api.sausages.list().then(setSausages).catch((err) => { console.error(err); setError("Failed to load"); });

  useEffect(() => { load(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.sausages.create({
      ...form,
      sales_price: parseFloat(form.sales_price),
      ordering_price: parseFloat(form.ordering_price),
    });
    setForm(emptyForm);
    load();
  };

  const handleDelete = async (id: number) => {
    await api.sausages.delete(id);
    load();
  };

  const handleUploadClick = (id: number) => {
    uploadTargetId.current = id;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const id = uploadTargetId.current;
    if (!file || !id) return;
    setUploading(id);
    await api.sausages.uploadImage(id, file);
    setUploading(null);
    load();
    e.target.value = "";
  };

  const grouped = sausages.reduce<Record<string, Sausage[]>>((acc, s) => {
    const cat = s.category || "Uncategorised";
    acc[cat] = acc[cat] ?? [];
    acc[cat].push(s);
    return acc;
  }, {});

  const sortedGroups = Object.entries(grouped).sort(([a], [b]) => {
    const ai = CATEGORIES.indexOf(a);
    const bi = CATEGORIES.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-100 mb-6">Sausages</h1>
      {error && <p className="text-red-400 font-medium mb-4">{error}</p>}

      <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 p-5 mb-6">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">Add New Sausage</h2>
        <form onSubmit={handleSubmit} className="flex flex-wrap gap-3 items-end">
          <input required placeholder="Name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className={inputCls} />
          <input placeholder="Description" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className={inputCls} />
          <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} className={inputCls}>
            <option value="">No category</option>
            {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <input required type="number" step="0.01" placeholder="Sales price / kg (€)" value={form.sales_price} onChange={e => setForm(f => ({ ...f, sales_price: e.target.value }))} className={`${inputCls} w-40`} />
          <input required type="number" step="0.01" placeholder="Ordering price / kg (€)" value={form.ordering_price} onChange={e => setForm(f => ({ ...f, ordering_price: e.target.value }))} className={`${inputCls} w-44`} />
          <button type="submit" className="bg-rose-700 hover:bg-rose-800 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
            + Add Sausage
          </button>
        </form>
      </div>

      <div className="flex flex-col gap-6">
        {sortedGroups.map(([category, items]) => (
          <div key={category} className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 overflow-hidden">
            <div className="bg-blue-950 px-6 py-3 border-b border-blue-800 flex items-center gap-3">
              <span className="text-white font-semibold">{category}</span>
              <span className="text-xs text-gray-400 bg-blue-800 px-2 py-0.5 rounded-full">{items.length}</span>
            </div>
            <table className="w-full text-sm">
              <thead className="border-b border-blue-800">
                <tr>
                  <th className="text-left px-6 py-3 font-semibold text-gray-400">Name</th>
                  <th className="text-left px-6 py-3 font-semibold text-gray-400">Sales / kg</th>
                  <th className="text-left px-6 py-3 font-semibold text-gray-400">Ordering / kg</th>
                  <th className="px-6 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-800">
                {items.map(s => (
                  <Fragment key={s.id}>
                    <tr
                      className="hover:bg-blue-800 transition-colors cursor-pointer"
                      onClick={() => setExpanded(expanded === s.id ? null : s.id)}
                    >
                      <td className="px-6 py-4 font-medium text-gray-100">{s.name}</td>
                      <td className="px-6 py-4 text-gray-400">€{s.sales_price.toFixed(2)}</td>
                      <td className="px-6 py-4 text-gray-400">€{s.ordering_price.toFixed(2)}</td>
                      <td className="px-6 py-4 text-right">
                        <button onClick={e => { e.stopPropagation(); handleDelete(s.id); }} className="text-xs text-red-400 hover:text-red-300 hover:underline transition-colors">
                          Delete
                        </button>
                      </td>
                    </tr>
                    {expanded === s.id && (
                      <tr className="bg-blue-950">
                        <td colSpan={4} className="px-6 py-4">
                          <div className="flex items-start gap-5">
                            {/* Image */}
                            <div className="shrink-0">
                              {s.image_url ? (
                                <img
                                  src={s.image_url}
                                  alt={s.name}
                                  className="w-24 h-24 object-cover rounded-lg border border-blue-700"
                                />
                              ) : (
                                <div className="w-24 h-24 rounded-lg border border-blue-700 bg-blue-900 flex items-center justify-center text-gray-600 text-xs text-center">
                                  No image
                                </div>
                              )}
                              <button
                                onClick={() => handleUploadClick(s.id)}
                                disabled={uploading === s.id}
                                className="mt-2 w-24 text-center text-xs px-2 py-1 rounded-lg bg-blue-800 hover:bg-blue-700 text-gray-300 hover:text-white border border-blue-600 transition-colors disabled:opacity-50"
                              >
                                {uploading === s.id ? "Uploading…" : s.image_url ? "Replace" : "Upload"}
                              </button>
                            </div>
                            {/* Description */}
                            <p className="text-gray-400 text-sm pt-1">
                              {s.description || <span className="italic text-gray-600">No description</span>}
                            </p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        ))}
        {sausages.length === 0 && (
          <p className="text-center text-gray-500 py-10">No sausages yet.</p>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
}
