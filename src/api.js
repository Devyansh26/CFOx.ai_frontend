const BASE_URL = "https://xzfqv11j-8000.inc1.devtunnels.ms";

export async function postQuery(query, dataset_name) {
  const res = await fetch(`${BASE_URL}/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, dataset_name }),
  });
  if (!res.ok) throw new Error(`API Error: ${res.status}`);
  return res.json();
}
