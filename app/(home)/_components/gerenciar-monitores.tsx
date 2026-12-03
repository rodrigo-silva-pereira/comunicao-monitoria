"use client"

import { useEffect, useState } from "react"
import { Search, UserPlus, Trash2, Loader2, Users } from "lucide-react"
import type { MonitorResumo } from "../types"

interface GerenciarMonitoresProps {
  monitoriaId: string
  monitoresAtuais: MonitorResumo[]
  onAtualizarMonitores: (novaLista: MonitorResumo[]) => void
}

export function GerenciarMonitores({
  monitoriaId,
  monitoresAtuais,
  onAtualizarMonitores,
}: GerenciarMonitoresProps) {
  const [busca, setBusca] = useState("")
  const [resultados, setResultados] = useState<MonitorResumo[]>([])
  const [buscando, setBuscando] = useState(false)
  const [processandoId, setProcessandoId] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  // Pesquisa discentes no Supabase com debounce de 300ms
  useEffect(() => {
    const termo = busca.trim()
    if (termo.length < 2) {
      setResultados([])
      return
    }

    const timer = setTimeout(async () => {
      setBuscando(true)
      setErro(null)
      try {
        const res = await fetch(
          `/api/usuarios/discentes?q=${encodeURIComponent(termo)}`
        )
        const data = await res.json()
        if (res.ok) {
          setResultados(data.discentes ?? [])
        } else {
          setErro(data.error ?? "Erro ao buscar discentes.")
        }
      } catch {
        setErro("Falha de conexão ao pesquisar discentes.")
      } finally {
        setBuscando(false)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [busca])

  const handleVincular = async (discente: MonitorResumo) => {
    setProcessandoId(discente.id)
    setErro(null)
    try {
      const res = await fetch("/api/monitorias/monitores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monitoriaId,
          discenteId: discente.id,
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        setErro(data.error ?? "Não foi possível vincular o monitor.")
        return
      }

      const jaExiste = monitoresAtuais.some((m) => m.id === discente.id)
      if (!jaExiste) {
        onAtualizarMonitores([...monitoresAtuais, data.monitor ?? discente])
      }
      setBusca("")
      setResultados([])
    } catch {
      setErro("Erro de rede ao vincular monitor.")
    } finally {
      setProcessandoId(null)
    }
  }

  const handleRemover = async (discenteId: string) => {
    setProcessandoId(discenteId)
    setErro(null)
    try {
      const res = await fetch("/api/monitorias/monitores", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monitoriaId,
          discenteId,
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        setErro(data.error ?? "Não foi possível remover o monitor.")
        return
      }

      onAtualizarMonitores(
        monitoresAtuais.filter((m) => m.id !== discenteId)
      )
    } catch {
      setErro("Erro de rede ao remover monitor.")
    } finally {
      setProcessandoId(null)
    }
  }

  const idsJaVinculados = new Set(monitoresAtuais.map((m) => m.id))

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-slate-800 font-semibold text-sm">
          <Users className="h-4 w-4 text-amber-600" />
          <span>Monitores da Disciplina ({monitoresAtuais.length})</span>
        </div>
      </div>

      {monitoresAtuais.length === 0 ? (
        <p className="text-xs text-slate-500 bg-slate-50 rounded-lg p-3 border border-dashed border-slate-200">
          Nenhum monitor vinculado ainda. Pesquise abaixo pelo nome ou matrícula do discente.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
          {monitoresAtuais.map((mon) => (
            <li
              key={mon.id}
              className="flex items-center justify-between px-3 py-2 bg-slate-50/60 text-sm"
            >
              <div>
                <p className="font-medium text-slate-800">{mon.nome}</p>
                {mon.matricula && (
                  <p className="text-xs text-slate-500">
                    Matrícula: {mon.matricula}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={processandoId === mon.id}
                onClick={() => handleRemover(mon.id)}
                title="Remover monitor"
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors"
              >
                {processandoId === mon.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                <span>Remover</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="space-y-2">
        <label className="block text-xs font-medium text-slate-600">
          Adicionar novo monitor
        </label>
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Digite o nome ou matrícula (ex: 202565607C)..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none"
          />
          {buscando && (
            <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-slate-400" />
          )}
        </div>

        {resultados.length > 0 && (
          <ul className="max-h-48 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white shadow-md">
            {resultados.map((discente) => {
              const jaVinculado = idsJaVinculados.has(discente.id)
              return (
                <li
                  key={discente.id}
                  className="flex items-center justify-between px-3 py-2 text-sm hover:bg-slate-50"
                >
                  <div>
                    <p className="font-medium text-slate-800">{discente.nome}</p>
                    <p className="text-xs text-slate-500">
                      {discente.matricula
                        ? `Matrícula: ${discente.matricula}`
                        : "Sem matrícula registrada"}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={jaVinculado || processandoId === discente.id}
                    onClick={() => handleVincular(discente)}
                    className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-amber-700 disabled:bg-slate-200 disabled:text-slate-500 transition-colors"
                  >
                    {processandoId === discente.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <UserPlus className="h-3.5 w-3.5" />
                    )}
                    <span>{jaVinculado ? "Já vinculado" : "Vincular"}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {busca.trim().length >= 2 && !buscando && resultados.length === 0 && (
          <p className="text-xs text-slate-500">
            Nenhum discente encontrado com "{busca}".
          </p>
        )}

        {erro && <p className="text-xs font-medium text-red-600">{erro}</p>}
      </div>
    </div>
  )
}