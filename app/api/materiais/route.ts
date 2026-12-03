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

  const formData = await request.formData()
  const monitoriaId = String(formData.get("monitoriaId") ?? "").trim()
  const titulo = String(formData.get("titulo") ?? "").trim()
  const descricao = String(formData.get("descricao") ?? "").trim()
  const arquivo = formData.get("arquivo") as File | null

  if (!monitoriaId || !titulo || !arquivo) {
    return NextResponse.json(
      { error: "Monitoria, título e arquivo são obrigatórios." },
      { status: 400 }
    )
  }

  const nomeLimpo = arquivo.name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Remove apenas os acentos, preservando as letras
    .replace(/\s+/g, "-")            // Troca espaços por hífen
    .replace(/[^a-zA-Z0-9._-]/g, ""); // Mantém letras, números, ponto (extensão), _ e -

  const caminhoStorage = `${monitoriaId}/${Date.now()}-${nomeLimpo}`
  const arrayBuffer = await arquivo.arrayBuffer()
  const buffer = new Uint8Array(arrayBuffer)

  const { error: errUpload } = await supabase.storage
    .from("materiais-monitoria")
    .upload(caminhoStorage, buffer, {
      contentType: arquivo.type || "application/octet-stream",
      upsert: false,
    })

  if (errUpload) {
    return NextResponse.json(
      { error: `Erro ao salvar arquivo no servidor: ${errUpload.message}` },
      { status: 403 }
    )
  }

  const { data: urlData } = supabase.storage
    .from("materiais-monitoria")
    .getPublicUrl(caminhoStorage)

  const { data: materialCriado, error: errDb } = await supabase
    .from("materiais_didaticos")
    .insert({
      monitoria_id: monitoriaId,
      autor_id: user.id,
      titulo,
      descricao: descricao || null,
      arquivo_url: urlData.publicUrl,
    })
    .select("id, titulo, descricao, arquivo_url, publicado_em, autor_id")
    .single()

  if (errDb) {
    await supabase.storage.from("materiais-monitoria").remove([caminhoStorage])
    return NextResponse.json({ error: errDb.message }, { status: 403 })
  }

  const { data: autorPerfil } = await supabase
    .from("usuarios")
    .select("nome, tipo_perfil")
    .eq("id", user.id)
    .maybeSingle()

  return NextResponse.json({
    material: {
      ...materialCriado,
      autor: autorPerfil ?? null,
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

  const { materialId } = await request.json()
  if (!materialId) {
    return NextResponse.json(
      { error: "materialId é obrigatório." },
      { status: 400 }
    )
  }

  const { data: material } = await supabase
    .from("materiais_didaticos")
    .select("id, arquivo_url")
    .eq("id", materialId)
    .maybeSingle()

  const { error } = await supabase
    .from("materiais_didaticos")
    .delete()
    .eq("id", materialId)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 403 })
  }

  if (material?.arquivo_url) {
    const marcador = "/materiais-monitoria/"
    const idx = material.arquivo_url.indexOf(marcador)
    if (idx !== -1) {
      const caminhoRelativo = decodeURIComponent(
        material.arquivo_url.slice(idx + marcador.length)
      )
      await supabase.storage
        .from("materiais-monitoria")
        .remove([caminhoRelativo])
    }
  }

  return NextResponse.json({ sucesso: true })
}