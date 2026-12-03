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

  const { monitoriaId, discenteId } = await request.json()

  if (!monitoriaId || !discenteId) {
    return NextResponse.json(
      { error: "monitoriaId e discenteId são obrigatórios." },
      { status: 400 }
    )
  }

  const { data: vinculoExistente } = await supabase
    .from("monitoria_monitores")
    .select("monitoria_id")
    .eq("discente_id", discenteId)
    .maybeSingle()

  if (vinculoExistente) {
    if (vinculoExistente.monitoria_id === monitoriaId) {
      return NextResponse.json(
        { error: "Este discente já está vinculado como monitor nesta disciplina." },
        { status: 409 }
      )
    }

    return NextResponse.json(
      {
        error:
          "Este discente já atua como monitor em outra disciplina (limite de 1 monitoria por discente).",
      },
      { status: 409 }
    )
  }

  const { error: errInsert } = await supabase
    .from("monitoria_monitores")
    .insert({ monitoria_id: monitoriaId, discente_id: discenteId })

  if (errInsert) {
    if (errInsert.code === "23505") {
      return NextResponse.json(
        {
          error:
            "Este discente já atua como monitor em outra disciplina (limite de 1 monitoria por discente).",
        },
        { status: 409 }
      )
    }

    return NextResponse.json({ error: errInsert.message }, { status: 403 })
  }

  const { data: monitor } = await supabase
    .from("usuarios")
    .select("id, nome, matricula")
    .eq("id", discenteId)
    .single()

  return NextResponse.json({ sucesso: true, monitor })
}

export async function DELETE(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 })
  }

  const { monitoriaId, discenteId } = await request.json()

  if (!monitoriaId || !discenteId) {
    return NextResponse.json(
      { error: "monitoriaId e discenteId são obrigatórios." },
      { status: 400 }
    )
  }

  const { error } = await supabase
    .from("monitoria_monitores")
    .delete()
    .eq("monitoria_id", monitoriaId)
    .eq("discente_id", discenteId)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 403 })
  }

  return NextResponse.json({ sucesso: true })
}