export interface Sausage {
  id: number;
  name: string;
  description?: string;
  unit: string;
  price_per_unit: number;
  category?: string;
}

export interface InventoryEntry {
  id: number;
  sausage_id: number;
  quantity: number;
  change_type: "restock" | "sale";
  note?: string;
  created_at: string;
  sausage: Sausage;
}

export interface StockLevel {
  sausage: Sausage;
  quantity: number;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  sausages: {
    list: () => request<Sausage[]>("/sausages/"),
    create: (data: Omit<Sausage, "id">) =>
      request<Sausage>("/sausages/", { method: "POST", body: JSON.stringify(data) }),
    delete: (id: number) =>
      request<void>(`/sausages/${id}`, { method: "DELETE" }),
  },
  inventory: {
    list: () => request<InventoryEntry[]>("/inventory/"),
    addEntry: (data: Omit<InventoryEntry, "id" | "created_at" | "sausage">) =>
      request<InventoryEntry>("/inventory/", { method: "POST", body: JSON.stringify(data) }),
    stock: () => request<StockLevel[]>("/inventory/stock"),
  },
};
