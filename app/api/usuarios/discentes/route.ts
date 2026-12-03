import { NextResponse } from "next/server"
import { createClient } from "@/utils/supabase/server"

export async function GET(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const q = (searchParams.get("q") ?? "").trim()

  if (q.length < 2) {
    return NextResponse.json({ discentes: [] })
  }

  const termo = q.replace(/[%_,()]/g, "")

  const { data: discentes, error } = await supabase
    .from("usuarios")
    .select("id, nome, matricula")
    .eq("tipo_perfil", "DISCENTE")
    .or(`nome.ilike.%${termo}%,matricula.ilike.%${termo}%`)
    .order("nome", { ascending: true })
    .limit(10)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ discentes: discentes ?? [] })
}