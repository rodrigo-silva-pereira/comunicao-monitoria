import { NextResponse } from "next/server"
import { createClient } from "@/utils/supabase/server"

export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 })
  }

  const { monitoriaId, diaSemana, horarioInicio, horarioFim, localOuLink } =
    await request.json()

  if (!monitoriaId || !diaSemana || !horarioInicio || !horarioFim || !localOuLink?.trim()) {
    return NextResponse.json(
      { error: "Todos os campos da sessão são obrigatórios." },
      { status: 400 }
    )
  }

  const { data: sessaoCriada, error } = await supabase
    .from("sessoes_monitoria")
    .insert({
      monitoria_id: monitoriaId,
      dia_semana: diaSemana,
      horario_inicio: horarioInicio,
      horario_fim: horarioFim,
      local_ou_link: localOuLink.trim(),
    })
    .select("id, dia_semana, horario_inicio, horario_fim, local_ou_link")
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 403 })
  }

  return NextResponse.json({
    sessao: {
      id: sessaoCriada.id,
      dia: sessaoCriada.dia_semana,
      horario: `${String(sessaoCriada.horario_inicio).slice(0, 5)} - ${String(sessaoCriada.horario_fim).slice(0, 5)}`,
      local: sessaoCriada.local_ou_link,
    },
  })
}

export async function DELETE(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 })
  }

  const { sessaoId } = await request.json()

  if (!sessaoId) {
    return NextResponse.json(
      { error: "sessaoId é obrigatório." },
      { status: 400 }
    )
  }

  const { error } = await supabase
    .from("sessoes_monitoria")
    .delete()
    .eq("id", sessaoId)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 403 })
  }

  return NextResponse.json({ sucesso: true })
}