import { useRef, useState } from "react";
import { api, ParsedItem, Sausage } from "../api/client";
import { inputCls } from "../styles";
import { useEffect } from "react";

type EditableItem = ParsedItem & { sausage_id: number | null };

const emptyNewSausage = { name: "", sales_price: "", ordering_price: "", category: "" };

export default function ShippingPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<"upload" | "review" | "done">("upload");
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [rawText, setRawText] = useState("");
  const [items, setItems] = useState<EditableItem[]>([]);
  const [sausages, setSausages] = useState<Sausage[]>([]);
  const [created, setCreated] = useState(0);
  const [creatingFor, setCreatingFor] = useState<number | null>(null);
  const [newSausage, setNewSausage] = useState(emptyNewSausage);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    api.sausages.list().then(setSausages).catch(() => {});
  }, []);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setParsing(true);
    try {
      const result = await api.shipping.parse(file);
      setRawText(result.raw_text);
      setItems(result.items.map(it => ({ ...it, sausage_id: it.matched_sausage_id })));
      setStep("review");
    } catch (err: any) {
      setError(err.message || "Failed to parse image");
    } finally {
      setParsing(false);
      e.target.value = "";
    }
  };

  const updateItem = (idx: number, patch: Partial<EditableItem>) => {
    setItems(prev => prev.map((it, i) => i === idx ? { ...it, ...patch } : it));
  };

  const removeItem = (idx: number) => {
    setItems(prev => prev.filter((_, i) => i !== idx));
  };

  const openCreateForm = (idx: number) => {
    setNewSausage({ ...emptyNewSausage, name: items[idx].raw_name });
    setCreatingFor(idx);
  };

  const handleCreateSausage = async (idx: number) => {
    if (!newSausage.name || !newSausage.sales_price) return;
    setCreating(true);
    try {
      const created = await api.sausages.create({
        name: newSausage.name,
        sales_price: parseFloat(newSausage.sales_price),
        ordering_price: parseFloat(newSausage.ordering_price) || 0,
        category: newSausage.category || undefined,
      });
      setSausages(prev => [...prev, created]);
      updateItem(idx, { sausage_id: created.id });
      setCreatingFor(null);
      setNewSausage(emptyNewSausage);
    } catch {
      setError("Failed to create sausage type.");
    } finally {
      setCreating(false);
    }
  };

  const handleImport = async () => {
    const valid = items.filter(it => it.sausage_id !== null);
    if (valid.length === 0) {
      setError("No items with a matched sausage to import.");
      return;
    }
    setImporting(true);
    setError("");
    try {
      const result = await api.shipping.import(
        valid.map(it => ({
          sausage_id: it.sausage_id!,
          weight_grams: it.weight_grams,
          quantity: it.quantity,
          production_date: it.production_date,
          expiration_date: it.expiration_date,
        }))
      );
      setCreated(result.created);
      setStep("done");
    } catch (err: any) {
      setError(err.message || "Import failed");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-100 mb-6">Shipping List Import</h1>
      {error && <p className="text-red-400 font-medium mb-4">{error}</p>}

      {step === "upload" && (
        <div className="bg-blue-900 rounded-xl border border-blue-800 p-8 flex flex-col items-center gap-4">
          <p className="text-gray-300 text-sm text-center max-w-sm">
            Upload a photo or scan of a sausage delivery note. The AI will extract the line items and match them to your product catalog.
          </p>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={parsing}
            className="bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-medium px-6 py-3 rounded-lg transition-colors"
          >
            {parsing ? "Parsing…" : "Upload Shipping List"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp"
            className="hidden"
            onChange={handleFile}
          />
        </div>
      )}

      {step === "review" && (
        <div className="flex flex-col gap-4">
          {rawText && (
            <div className="bg-blue-900 rounded-xl border border-blue-800 p-4">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Raw text read from image</p>
              <pre className="text-gray-300 text-xs whitespace-pre-wrap font-mono">{rawText}</pre>
            </div>
          )}

          <div className="bg-blue-900 rounded-xl border border-blue-800 overflow-hidden">
            <div className="bg-blue-950 px-6 py-3 border-b border-blue-800 flex items-center justify-between">
              <span className="text-white font-semibold">Parsed Items ({items.length})</span>
              <span className="text-xs text-gray-400">Review and correct before importing</span>
            </div>
            <div className="divide-y divide-blue-800">
              {items.map((item, idx) => (
                <div key={idx} className="p-4 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs text-gray-500 uppercase tracking-wide">Detected as</span>
                      <p className="text-gray-200 text-sm font-medium">{item.raw_name}</p>
                    </div>
                    <button onClick={() => removeItem(idx)} className="text-xs text-red-400 hover:text-red-300 shrink-0">
                      Remove
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">Match to sausage</label>
                      <select
                        value={item.sausage_id ?? ""}
                        onChange={e => updateItem(idx, { sausage_id: e.target.value ? parseInt(e.target.value) : null })}
                        className={inputCls}
                      >
                        <option value="">— unmatched —</option>
                        {sausages.map(s => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">Weight per piece (g)</label>
                      <input
                        type="number"
                        value={item.weight_grams}
                        onChange={e => updateItem(idx, { weight_grams: parseInt(e.target.value) || 0 })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">Quantity</label>
                      <input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={e => updateItem(idx, { quantity: parseInt(e.target.value) || 1 })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">Production date</label>
                      <input
                        type="date"
                        value={item.production_date}
                        onChange={e => updateItem(idx, { production_date: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">Expiration date</label>
                      <input
                        type="date"
                        value={item.expiration_date}
                        onChange={e => updateItem(idx, { expiration_date: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  {item.sausage_id === null && creatingFor !== idx && (
                    <div className="flex items-center gap-3">
                      <p className="text-xs text-yellow-400">No sausage matched — select one above or create a new type.</p>
                      <button
                        onClick={() => openCreateForm(idx)}
                        className="text-xs text-rose-400 hover:text-rose-300 whitespace-nowrap"
                      >
                        + Create new sausage type
                      </button>
                    </div>
                  )}
                  {creatingFor === idx && (
                    <div className="bg-blue-950 border border-blue-700 rounded-lg p-4 flex flex-col gap-3">
                      <p className="text-xs font-semibold text-gray-300 uppercase tracking-wide">New sausage type</p>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="sm:col-span-2">
                          <label className="text-xs text-gray-500 block mb-1">Name *</label>
                          <input
                            type="text"
                            value={newSausage.name}
                            onChange={e => setNewSausage(p => ({ ...p, name: e.target.value }))}
                            className={inputCls + " w-full"}
                          />
                        </div>
                        <div>
                          <label className="text-xs text-gray-500 block mb-1">Sales price (€) *</label>
                          <input
                            type="number"
                            min={0}
                            step={0.01}
                            value={newSausage.sales_price}
                            onChange={e => setNewSausage(p => ({ ...p, sales_price: e.target.value }))}
                            className={inputCls + " w-full"}
                          />
                        </div>
                        <div>
                          <label className="text-xs text-gray-500 block mb-1">Order price (€)</label>
                          <input
                            type="number"
                            min={0}
                            step={0.01}
                            value={newSausage.ordering_price}
                            onChange={e => setNewSausage(p => ({ ...p, ordering_price: e.target.value }))}
                            className={inputCls + " w-full"}
                          />
                        </div>
                        <div>
                          <label className="text-xs text-gray-500 block mb-1">Category</label>
                          <input
                            type="text"
                            value={newSausage.category}
                            onChange={e => setNewSausage(p => ({ ...p, category: e.target.value }))}
                            className={inputCls + " w-full"}
                          />
                        </div>
                      </div>
                      <div className="flex gap-2 justify-end">
                        <button
                          onClick={() => setCreatingFor(null)}
                          className="text-xs px-3 py-1.5 rounded-lg border border-blue-600 text-gray-400 hover:bg-blue-800 transition-colors"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleCreateSausage(idx)}
                          disabled={creating || !newSausage.name || !newSausage.sales_price}
                          className="text-xs px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-medium transition-colors"
                        >
                          {creating ? "Creating…" : "Create & assign"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-3 justify-end">
            <button
              onClick={() => { setStep("upload"); setItems([]); setRawText(""); }}
              className="px-4 py-2 text-sm rounded-lg border border-blue-700 text-gray-300 hover:bg-blue-800 transition-colors"
            >
              Start Over
            </button>
            <button
              onClick={handleImport}
              disabled={importing || items.every(it => it.sausage_id === null)}
              className="bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-medium px-6 py-2 rounded-lg transition-colors text-sm"
            >
              {importing ? "Importing…" : `Import ${items.filter(it => it.sausage_id !== null).length} items`}
            </button>
          </div>
        </div>
      )}

      {step === "done" && (
        <div className="bg-blue-900 rounded-xl border border-blue-800 p-8 flex flex-col items-center gap-4">
          <p className="text-green-400 text-lg font-semibold">Import complete!</p>
          <p className="text-gray-300 text-sm">{created} piece{created !== 1 ? "s" : ""} added to inventory.</p>
          <button
            onClick={() => { setStep("upload"); setItems([]); setRawText(""); setCreated(0); }}
            className="bg-rose-700 hover:bg-rose-800 text-white font-medium px-6 py-2 rounded-lg transition-colors text-sm"
          >
            Import Another
          </button>
        </div>
      )}
    </div>
  );
}
