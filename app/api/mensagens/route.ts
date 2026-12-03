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
  const canalId = searchParams.get("canalId")

  if (!canalId) {
    return NextResponse.json(
      { error: "Parâmetro canalId é obrigatório." },
      { status: 400 }
    )
  }

  const { data: mensagens, error } = await supabase
    .from("mensagens")
    .select(`
      id,
      canal_id,
      autor_id,
      conteudo,
      enviada_em,
      autor:usuarios!mensagens_autor_id_fkey ( id, nome, tipo_perfil )
    `)
    .eq("canal_id", canalId)
    .order("enviada_em", { ascending: true })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 403 })
  }

  return NextResponse.json({ mensagens: mensagens ?? [] })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 })
  }

  const { canalId, conteudo } = await request.json()

  if (!canalId || !conteudo?.trim()) {
    return NextResponse.json(
      { error: "canalId e conteúdo são obrigatórios." },
      { status: 400 }
    )
  }

  const { data: novaMensagem, error } = await supabase
    .from("mensagens")
    .insert({
      canal_id: canalId,
      autor_id: user.id,
      conteudo: conteudo.trim(),
    })
    .select(`
      id,
      canal_id,
      autor_id,
      conteudo,
      enviada_em,
      autor:usuarios!mensagens_autor_id_fkey ( id, nome, tipo_perfil )
    `)
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 403 })
  }

  return NextResponse.json({ mensagem: novaMensagem })
}