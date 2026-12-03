"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2, Send } from "lucide-react"
import { createClient } from "@/utils/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Mensagem } from "../types"

interface AbaChatProps {
  canalId?: string | null
  idsMonitores?: string[]
  mensagensIniciais?: Mensagem[]
  placeholder: string
  emptyMessage: string
  isPrivado?: boolean
}

export function AbaChat({
  canalId,
  idsMonitores = [],
  mensagensIniciais = [],
  placeholder,
  emptyMessage,
  isPrivado = false,
}: AbaChatProps) {
  const [mensagens, setMensagens] = useState<Mensagem[]>(mensagensIniciais)
  const [texto, setTexto] = useState("")
  const [carregando, setCarregando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const fimListaRef = useRef<HTMLDivElement>(null)

  const scrollParaFim = () => {
    fimListaRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  const mapearParaMensagemUI = (item: any): Mensagem => {
    const autorObj = Array.isArray(item.autor) ? item.autor[0] : item.autor
    let papel: Mensagem["papel"] = "DISCENTE"

    if (autorObj?.tipo_perfil === "DOCENTE") {
      papel = "DOCENTE"
    } else if (idsMonitores.includes(item.autor_id)) {
      papel = "MONITOR"
    }

    const horario = item.enviada_em
      ? new Date(item.enviada_em).toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
        })
      : ""

    return {
      id: item.id,
      autor: autorObj?.nome ?? "Usuário",
      papel,
      horario,
      texto: item.conteudo,
    }
  }

  useEffect(() => {
    if (!canalId) {
      setMensagens([])
      return
    }

    let ativo = true

    const carregarHistorico = async () => {
      setCarregando(true)
      setErro(null)
      try {
        const res = await fetch(`/api/mensagens?canalId=${canalId}`)
        const data = await res.json()
        if (!ativo) return

        if (!res.ok) {
          setErro(data.error ?? "Sem permissão para acessar este canal.")
          return
        }

        const formatadas = (data.mensagens ?? []).map(mapearParaMensagemUI)
        setMensagens(formatadas)
        setTimeout(scrollParaFim, 50)
      } catch {
        if (ativo) setErro("Erro de conexão ao carregar mensagens.")
      } finally {
        if (ativo) setCarregando(false)
      }
    }

    carregarHistorico()

    const supabase = createClient()
    const channel = supabase
      .channel(`aba-chat-${canalId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "mensagens",
          filter: `canal_id=eq.${canalId}`,
        },
        async (payload) => {
          const novaRaw = payload.new as any

          const { data: autorData } = await supabase
            .from("usuarios")
            .select("id, nome, tipo_perfil")
            .eq("id", novaRaw.autor_id)
            .maybeSingle()

          const mensagemFormatada = mapearParaMensagemUI({
            ...novaRaw,
            autor: autorData,
          })

          setMensagens((prev) => {
            if (prev.some((m) => m.id === mensagemFormatada.id)) return prev
            return [...prev, mensagemFormatada]
          })
          setTimeout(scrollParaFim, 50)
        }
      )
      .subscribe()

    return () => {
      ativo = false
      supabase.removeChannel(channel)
    }
  }, [canalId, idsMonitores.join(",")])

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!texto.trim() || !canalId || enviando) return

    const conteudoEnvio = texto.trim()
    setTexto("")
    setEnviando(true)
    setErro(null)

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
        const formatada = mapearParaMensagemUI(data.mensagem)
        setMensagens((prev) =>
          prev.some((m) => m.id === formatada.id) ? prev : [...prev, formatada]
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

  const renderBadgePapel = (papel: Mensagem["papel"]) => {
    if (papel === "DOCENTE") {
      return (
        <Badge className="bg-red-800 text-white text-[10px] px-1.5 py-0">
          Docente
        </Badge>
      )
    }
    if (papel === "MONITOR") {
      return (
        <Badge className="bg-amber-600 text-white text-[10px] px-1.5 py-0">
          Monitor
        </Badge>
      )
    }
    return (
      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
        Discente
      </Badge>
    )
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {isPrivado && (
        <div className="bg-red-50/80 border-b border-red-200 px-4 py-2 text-[9px] sm:text-xs text-red-900 flex items-center gap-1.5 shrink-0">
          Canal restrito de alinhamento pedagógico entre o Docente Orientador e o Monitor.
        </div>
      )}

      <div className="flex-1 min-h-0 p-4 space-y-4 overflow-y-auto">
        {carregando ? (
          <div className="flex items-center justify-center py-12 text-slate-400 gap-2 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Carregando mensagens...</span>
          </div>
        ) : erro ? (
          <p className="text-center text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-3">
            {erro}
          </p>
        ) : mensagens.length === 0 ? (
          <p className="text-center text-sm text-slate-400 py-12">
            {emptyMessage}
          </p>
        ) : (
          mensagens.map((msg) => (
            <div key={msg.id} className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-xs text-slate-900">
                  {msg.autor}
                </span>
                {renderBadgePapel(msg.papel)}
                <span className="text-[11px] text-slate-400">
                  {msg.horario}
                </span>
              </div>
              <p className="text-sm text-slate-700 rounded-lg px-3.5 py-2 inline-block max-w-2xl border bg-slate-50 border-slate-100">
                {msg.texto}
              </p>
            </div>
          ))
        )}
        <div ref={fimListaRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-200 bg-slate-50 p-3 flex items-center gap-3 shrink-0"
      >
        <Input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={placeholder}
          disabled={!canalId || enviando}
          className="h-11 px-4 rounded-none bg-white border-slate-200 shadow-none focus-visible:ring-1"
        />
        <Button
          type="submit"
          disabled={!canalId || !texto.trim() || enviando}
          className="h-11 sm:px-5 rounded-none bg-transparent sm:bg-red-800 sm:hover:bg-red-900 sm:text-white text-red-800 gap-2 shrink-0 cursor-pointer"
        >
          {enviando ? (
            <Loader2 className="w-5! h-5! sm:h-4! sm:w-4! animate-spin" />
          ) : (
            <Send className="w-5! h-5! sm:h-4! sm:w-4!" />
          )}
          <span className="hidden sm:inline">Enviar</span>
        </Button>
      </form>
    </div>
  )
}