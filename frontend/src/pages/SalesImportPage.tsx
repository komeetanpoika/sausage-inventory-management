import { useRef, useState, useEffect } from "react";
import { api, ParsedSaleRow, ImportSaleRow, Sausage } from "../api/client";
import { inputCls } from "../styles";

type EditableRow = ParsedSaleRow & { sausage_id: number | null };

export default function SalesImportPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<"upload" | "review" | "done">("upload");
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [rows, setRows] = useState<EditableRow[]>([]);
  const [sausages, setSausages] = useState<Sausage[]>([]);
  const [soldPieces, setSoldPieces] = useState(0);

  useEffect(() => {
    api.sausages.list().then(setSausages).catch(() => {});
  }, []);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setParsing(true);
    try {
      const parsed = await api.salesImport.parse(file);
      setRows(parsed.map(r => ({ ...r, sausage_id: r.matched_sausage_id })));
      setStep("review");
    } catch (err: any) {
      setError(err.message || "Failed to parse file");
    } finally {
      setParsing(false);
      e.target.value = "";
    }
  };

  const update = (idx: number, patch: Partial<EditableRow>) => {
    setRows(prev => prev.map((r, i) => i === idx ? { ...r, ...patch } : r));
  };

  const handleImport = async () => {
    const valid = rows.filter(r => r.sausage_id !== null && r.quantity > 0);
    if (valid.length === 0) {
      setError("No valid rows to import.");
      return;
    }
    setImporting(true);
    setError("");
    try {
      const importRows: ImportSaleRow[] = valid.map(r => ({
        sausage_id: r.sausage_id!,
        sales_euros: r.sales_euros,
        quantity: r.quantity,
        unit: r.unit,
        weight_per_piece_grams: r.weight_per_piece_grams,
      }));
      const result = await api.salesImport.import(importRows);
      setSoldPieces(result.sold_pieces);
      setStep("done");
    } catch (err: any) {
      setError(err.message || "Import failed");
    } finally {
      setImporting(false);
    }
  };

  const reset = () => {
    setStep("upload");
    setRows([]);
    setError("");
    setSoldPieces(0);
  };

  const matchedCount = rows.filter(r => r.sausage_id !== null).length;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-gray-100">Sales Import</h1>
      {error && <p className="text-red-400 font-medium">{error}</p>}

      {step === "upload" && (
        <div className="bg-blue-900 rounded-xl border border-blue-800 p-8 flex flex-col items-center gap-4">
          <p className="text-gray-300 text-sm text-center max-w-sm">
            Upload an Excel (.xlsx) file with columns: Item name, EAN, Sales (€), Quantity (pieces or kg).
          </p>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={parsing}
            className="bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-medium px-6 py-3 rounded-lg transition-colors"
          >
            {parsing ? "Parsing…" : "Upload Sales File"}
          </button>
          <input ref={fileInputRef} type="file" accept=".xlsx" className="hidden" onChange={handleFile} />
        </div>
      )}

      {step === "review" && (
        <div className="flex flex-col gap-4">
          <div className="bg-blue-900 rounded-xl border border-blue-800 overflow-hidden">
            <div className="bg-blue-950 px-6 py-3 border-b border-blue-800 flex items-center justify-between">
              <span className="text-white font-semibold">Rows ({rows.length})</span>
              <span className="text-xs text-gray-400">{matchedCount} matched · review before importing</span>
            </div>
            <table className="w-full text-sm">
              <thead className="border-b border-blue-800">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-gray-400">Item (from file)</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-400">Match to sausage</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-400">Sales (€)</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-400">Qty</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-400">Unit</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-400">g/piece</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-800">
                {rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-blue-800 transition-colors">
                    <td className="px-4 py-3">
                      <p className="text-gray-100 font-medium">{row.raw_name}</p>
                      {row.ean && <p className="text-xs text-gray-500">EAN: {row.ean}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.sausage_id ?? ""}
                        onChange={e => update(idx, { sausage_id: e.target.value ? parseInt(e.target.value) : null })}
                        className={`${inputCls} text-xs`}
                      >
                        <option value="">— unmatched —</option>
                        {sausages.map(s => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right text-gray-300">
                      €{row.sales_euros.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <input
                        type="number"
                        min={0}
                        step={0.001}
                        value={row.quantity}
                        onChange={e => update(idx, { quantity: parseFloat(e.target.value) || 0 })}
                        className={`${inputCls} w-20 text-right`}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.unit}
                        onChange={e => update(idx, { unit: e.target.value as "kg" | "pcs" })}
                        className={`${inputCls} text-xs`}
                      >
                        <option value="kg">kg</option>
                        <option value="pcs">pcs</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {row.unit === "pcs" ? (
                        <input
                          type="number"
                          min={1}
                          step={1}
                          value={row.weight_per_piece_grams}
                          onChange={e => update(idx, { weight_per_piece_grams: parseFloat(e.target.value) || 1000 })}
                          className={`${inputCls} w-20 text-right`}
                        />
                      ) : (
                        <span className="text-gray-500 text-xs">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex gap-3 justify-end">
            <button
              onClick={reset}
              className="px-4 py-2 text-sm rounded-lg border border-blue-700 text-gray-300 hover:bg-blue-800 transition-colors"
            >
              Start Over
            </button>
            <button
              onClick={handleImport}
              disabled={importing || matchedCount === 0}
              className="bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-medium px-6 py-2 rounded-lg transition-colors text-sm"
            >
              {importing ? "Importing…" : `Import ${matchedCount} row${matchedCount !== 1 ? "s" : ""}`}
            </button>
          </div>
        </div>
      )}

      {step === "done" && (
        <div className="bg-blue-900 rounded-xl border border-blue-800 p-8 flex flex-col items-center gap-4">
          <p className="text-green-400 text-lg font-semibold">Import complete!</p>
          <p className="text-gray-300 text-sm">{soldPieces} piece{soldPieces !== 1 ? "s" : ""} marked as sold.</p>
          <button
            onClick={reset}
            className="bg-rose-700 hover:bg-rose-800 text-white font-medium px-6 py-2 rounded-lg transition-colors text-sm"
          >
            Import Another
          </button>
        </div>
      )}
    </div>
  );
}
