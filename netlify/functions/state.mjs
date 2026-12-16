import { getStore } from "@netlify/blobs";

// Persistência central do ponto doméstico: um JSON no Netlify Blobs do próprio site.
// Sem login/PIN por decisão do uso doméstico; último salvamento vence.
export default async (req) => {
  const store = getStore("ponto");
  if (req.method === "GET") {
    const state = await store.get("state", { type: "json" });
    return Response.json(state ?? { employees: [], punches: [] });
  }
  if (req.method === "PUT" || req.method === "POST") {
    const body = await req.json().catch(() => null);
    if (!body || !Array.isArray(body.employees) || !Array.isArray(body.punches) ||
        body.employees.length > 200 || body.punches.length > 20000) {
      return new Response("Estado inválido", { status: 400 });
    }
    await store.setJSON("state", { employees: body.employees, punches: body.punches });
    return Response.json({ ok: true, savedAt: new Date().toISOString() });
  }
  return new Response("Método não suportado", { status: 405 });
};
