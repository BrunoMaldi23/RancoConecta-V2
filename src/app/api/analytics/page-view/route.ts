import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const bodySchema = z.object({ pathname: z.enum(["/", "/empresas"]) });

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }

  if (!bodySchema.safeParse(body).success) {
    return NextResponse.json({ error: "Ruta pública no permitida" }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.from("analytics_events").insert({ event_type: "page_view" });
    if (error) return NextResponse.json({ error: "No se pudo registrar la visita" }, { status: 503 });
    return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Analítica no disponible" }, { status: 503 });
  }
}
