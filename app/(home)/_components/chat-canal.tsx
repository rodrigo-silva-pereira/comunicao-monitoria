"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2, Lock, Send } from "lucide-react"
import { createClient } from "@/utils/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"

interface MensagemItem {
  id: string
  canal_id: string
  autor_id: string
  conteudo: string
  enviada_em: string
  autor?: {
    id: string
    nome: string
    tipo_perfil: "DOCENTE" | "DISCENTE"
  } | null
}

interface ChatCanalProps {
  canalId: string | null
  tipoCanal: "PUBLICO" | "PRIVADO"
  usuarioAtualId: string
  idsMonitores: string[]
}

export function ChatCanal({
  canalId,
  tipoCanal,
  usuarioAtualId,
  idsMonitores,
}: ChatCanalProps) {
  const [mensagens, setMensagens] = useState<MensagemItem[]>([])
  const [texto, setTexto] = useState("")
  const [carregando, setCarregando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const fimChatRef = useRef<HTMLDivElement>(null)

  const scrollParaFim = () => {
    fimChatRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  // 1. Carrega histórico do canal selecionado e escuta novas mensagens via Realtime
  useEffect(() => {
    if (!canalId) {
      setMensagens([])
      return
    }

    let ativo = true
    const carregarMensagens = async () => {
      setCarregando(true)
      setErro(null)
      try {
        const res = await fetch(`/api/mensagens?canalId=${canalId}`)
        const data = await res.json()
        if (!ativo) return
        if (res.ok) {
          setMensagens(data.mensagens ?? [])
          setTimeout(scrollParaFim, 50)
        } else {
          setErro(data.error ?? "Sem permissão para acessar este canal.")
        }
      } catch {
        if (ativo) setErro("Erro de conexão ao carregar mensagens.")
      } finally {
        if (ativo) setCarregando(false)
      }
    }

    carregarMensagens()

    const supabase = createClient()
    const channel = supabase
      .channel(`mensagens-canal-${canalId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "mensagens",
          filter: `canal_id=eq.${canalId}`,
        },
        async (payload) => {
          const nova = payload.new as MensagemItem
          // Evita duplicata caso já tenha sido inserida localmente pelo remetente
          setMensagens((prev) => {
            if (prev.some((m) => m.id === nova.id)) return prev
            return [...prev, nova]
          })

          // Busca nome/perfil do autor se não veio no payload
          const { data: autorData } = await supabase
            .from("usuarios")
            .select("id, nome, tipo_perfil")
            .eq("id", nova.autor_id)
            .maybeSingle()

          if (autorData) {
            setMensagens((prev) =>
              prev.map((m) =>
                m.id === nova.id ? { ...m, autor: autorData } : m
              )
            )
          }
          setTimeout(scrollParaFim, 50)
        }
      )
      .subscribe()

    return () => {
      ativo = false
      supabase.removeChannel(channel)
    }
  }, [canalId])

  const handleEnviar = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!canalId || !texto.trim() || enviando) return

    setEnviando(true)
    setErro(null)
    const conteudoEnvio = texto.trim()
    setTexto("")

    try {
      const res = await fetch("/api/mensagens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          canalId,
          conteudo: conteudoEnvio,
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        setErro(data.error ?? "Não foi possível enviar a mensagem.")
        setTexto(conteudoEnvio)
        return
      }

      if (data.mensagem) {
        setMensagens((prev) =>
          prev.some((m) => m.id === data.mensagem.id)
            ? prev
            : [...prev, data.mensagem]
        )
        setTimeout(scrollParaFim, 50)
      }
    } catch {
      setErro("Falha de rede ao enviar mensagem.")
      setTexto(conteudoEnvio)
    } finally {
      setEnviando(false)
    }
  }

  if (!canalId) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center text-slate-500 text-xs bg-slate-50 rounded-lg border border-dashed border-slate-200 p-6">
        <Lock className="w-5 h-5 mb-2 text-slate-400" />
        <p>Canal não disponível ou sem permissão de acesso.</p>
      </div>
    )
  }

  const obterCargoBadge = (autor?: MensagemItem["autor"]) => {
    if (!autor) return null
    if (autor.tipo_perfil === "DOCENTE") {
      return (
        <Badge className="bg-red-800 text-white text-[10px] px-1.5 py-0 h-4">
          Docente
        </Badge>
      )
    }
    if (idsMonitores.includes(autor.id)) {
      return (
        <Badge className="bg-amber-100 text-amber-900 text-[10px] px-1.5 py-0 h-4">
          Monitor
        </Badge>
      )
    }
    return null
  }

  return (
    <div className="flex flex-col h-120 border border-slate-200 rounded-xl bg-white overflow-hidden">
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50">
        {carregando ? (
          <div className="flex items-center justify-center h-full text-slate-400 gap-2 text-xs">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Carregando mensagens...</span>
          </div>
        ) : erro ? (
          <div className="text-center text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-3">
            {erro}
          </div>
        ) : mensagens.length === 0 ? (
          <div className="flex items-center justify-center h-full text-center text-xs text-slate-400">
            Nenhuma mensagem neste canal{" "}
            {tipoCanal === "PRIVADO" ? "privado" : "público"} ainda. Inicie a
            conversa abaixo!
          </div>
        ) : (
          mensagens.map((msg) => {
            const ehMinha = msg.autor_id === usuarioAtualId
            const horaFormatada = msg.enviada_em
              ? new Date(msg.enviada_em).toLocaleTimeString("pt-BR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : ""

            return (
              <div
                key={msg.id}
                className={`flex flex-col max-w-[80%] ${
                  ehMinha ? "ml-auto items-end" : "mr-auto items-start"
                }`}
              >
                <div className="flex items-center gap-1.5 mb-1 px-1">
                  <span className="text-[11px] font-semibold text-slate-700">
                    {ehMinha ? "Você" : msg.autor?.nome ?? "Usuário"}
                  </span>
                  {obterCargoBadge(msg.autor)}
                  <span className="text-[10px] text-slate-400">
                    {horaFormatada}
                  </span>
                </div>

                <div
                  className={`rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-xs ${
                    ehMinha
                      ? "bg-red-800 text-white rounded-br-sm"
                      : "bg-white border border-slate-200 text-slate-800 rounded-bl-sm"
                  }`}
                >
                  {msg.conteudo}
                </div>
              </div>
            )
          })
        )}
        <div ref={fimChatRef} />
      </div>

      <form
        onSubmit={handleEnviar}
        className="border-t border-slate-200 bg-white p-3 flex items-center gap-2"
      >
        <Input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={
            tipoCanal === "PRIVADO"
              ? "Mensagem privada entre docente e monitores..."
              : "Tire uma dúvida ou envie um aviso para a turma..."
          }
          className="h-9 text-xs"
          disabled={enviando}
        />
        <Button
          type="submit"
          size="sm"
          disabled={!texto.trim() || enviando}
          className="h-9 px-3.5 bg-red-800 hover:bg-red-900 text-white gap-1.5 shrink-0 cursor-pointer"
        >
          {enviando ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Send className="w-3.5 h-3.5" />
          )}
          <span>Enviar</span>
        </Button>
      </form>
    </div>
  )
}