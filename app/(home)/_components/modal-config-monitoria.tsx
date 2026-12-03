"use client"

import { useEffect, useState } from "react"
import {
  Calendar,
  Loader2,
  MapPin,
  Plus,
  Search,
  Settings,
  Trash2,
  UserMinus,
  UserPlus,
} from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Disciplina, MonitorResumo, TiposUsuario } from "../types"

interface ModalConfigSalaProps {
  disciplina: Disciplina
  perfil: TiposUsuario
  onAtualizarSessoes: (
    codigoDisciplina: string,
    novasSessoes: { dia: string; horario: string; local: string }[]
  ) => void
  onAtualizarMonitores: (
    codigoDisciplina: string,
    novaLista: MonitorResumo[]
  ) => void
}

const DIAS_SEMANA = [
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
]

export function ModalConfigSala({
  disciplina,
  perfil,
  onAtualizarSessoes,
  onAtualizarMonitores,
}: ModalConfigSalaProps) {
  const [open, setOpen] = useState(false)
  const [dia, setDia] = useState("Segunda-feira")
  const [horaInicio, setHoraInicio] = useState("14:00")
  const [horaFim, setHoraFim] = useState("16:00")
  const [local, setLocal] = useState("")
  const [erroHorario, setErroHorario] = useState("")
  const [buscaMonitor, setBuscaMonitor] = useState("")
  const [resultadosBusca, setResultadosBusca] = useState<MonitorResumo[]>([])
  const [buscando, setBuscando] = useState(false)
  const [processandoMonitorId, setProcessandoMonitorId] = useState<string | null>(
    null
  )
  const [processandoSessao, setProcessandoSessao] = useState(false)
  const [removendoSessaoId, setRemovendoSessaoId] = useState<string | null>(null)

  const [erroMonitor, setErroMonitor] = useState("")

  const monitoresAtuais = disciplina.monitoresLista ?? []

  useEffect(() => {
    const termo = buscaMonitor.trim()
    if (termo.length < 2) {
      setResultadosBusca([])
      return
    }

    const timer = setTimeout(async () => {
      setBuscando(true)
      setErroMonitor("")
      try {
        const res = await fetch(
          `/api/usuarios/discentes?q=${encodeURIComponent(termo)}`
        )
        const data = await res.json()
        if (res.ok) {
          setResultadosBusca(data.discentes ?? [])
        } else {
          setErroMonitor(data.error ?? "Erro ao pesquisar discentes.")
        }
      } catch {
        setErroMonitor("Falha de conexão ao pesquisar discentes.")
      } finally {
        setBuscando(false)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [buscaMonitor])

  const handleAdicionarSessao = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!dia || !horaInicio || !horaFim || !local.trim() || processandoSessao) return

    if (horaFim <= horaInicio) {
      setErroHorario("O horário de término deve ser maior que o de início.")
      return
    }

    if (!disciplina.id) {
      setErroHorario("ID da monitoria não encontrado.")
      return
    }

    setErroHorario("")
    setProcessandoSessao(true)

    try {
      const res = await fetch("/api/monitorias/sessoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monitoriaId: disciplina.id,
          diaSemana: dia,
          horarioInicio: horaInicio,
          horarioFim: horaFim,
          localOuLink: local.trim(),
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        setErroHorario(data.error ?? "Não foi possível salvar a sessão.")
        return
      }

      const novaSessao = data.sessao ?? {
        dia,
        horario: `${horaInicio} - ${horaFim}`,
        local: local.trim(),
      }

      onAtualizarSessoes(disciplina.codigo, [...disciplina.sessoes, novaSessao])
      setLocal("")
    } catch {
      setErroHorario("Falha de rede ao salvar a sessão.")
    } finally {
      setProcessandoSessao(false)
    }
  }

  const handleRemoverSessao = async (idx: number, sessaoId?: string) => {
    if (!sessaoId) {
      const atualizadas = disciplina.sessoes.filter((_, i) => i !== idx)
      onAtualizarSessoes(disciplina.codigo, atualizadas)
      return
    }

    setRemovendoSessaoId(sessaoId)
    setErroHorario("")

    try {
      const res = await fetch("/api/monitorias/sessoes", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessaoId }),
      })

      const data = await res.json()
      if (!res.ok) {
        setErroHorario(data.error ?? "Não foi possível remover a sessão.")
        return
      }

      const atualizadas = disciplina.sessoes.filter((s, i) =>
        s.id ? s.id !== sessaoId : i !== idx
      )
      onAtualizarSessoes(disciplina.codigo, atualizadas)
    } catch {
      setErroHorario("Falha de rede ao remover a sessão.")
    } finally {
      setRemovendoSessaoId(null)
    }
  }

  const handleVincularMonitor = async (discente: MonitorResumo) => {
    if (!disciplina.id) {
      setErroMonitor("ID da monitoria não encontrado.")
      return
    }

    setProcessandoMonitorId(discente.id)
    setErroMonitor("")

    try {
      const res = await fetch("/api/monitorias/monitores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monitoriaId: disciplina.id,
          discenteId: discente.id,
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        setErroMonitor(data.error ?? "Não foi possível vincular o monitor.")
        return
      }

      const jaExiste = monitoresAtuais.some((m) => m.id === discente.id)
      if (!jaExiste) {
        onAtualizarMonitores(disciplina.codigo, [
          ...monitoresAtuais,
          data.monitor ?? discente,
        ])
      }

      setBuscaMonitor("")
      setResultadosBusca([])
    } catch {
      setErroMonitor("Erro de rede ao vincular monitor.")
    } finally {
      setProcessandoMonitorId(null)
    }
  }

  const handleRemoverMonitor = async (discenteId: string) => {
    if (!disciplina.id) return

    setProcessandoMonitorId(discenteId)
    setErroMonitor("")

    try {
      const res = await fetch("/api/monitorias/monitores", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monitoriaId: disciplina.id,
          discenteId,
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        setErroMonitor(data.error ?? "Não foi possível remover o monitor.")
        return
      }

      onAtualizarMonitores(
        disciplina.codigo,
        monitoresAtuais.filter((m) => m.id !== discenteId)
      )
    } catch {
      setErroMonitor("Erro de rede ao remover monitor.")
    } finally {
      setProcessandoMonitorId(null)
    }
  }

  const idsJaVinculados = new Set(monitoresAtuais.map((m) => m.id))

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className={buttonVariants({
          variant: "outline",
          size: "sm",
          className:
            "h-8 gap-1.5 text-xs border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer",
        })}
      >
        <Settings className="w-3.5 h-3.5 text-slate-600" />
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base">
            Configurações — {disciplina.codigo}
          </DialogTitle>
          <DialogDescription className="text-xs">
            Gerencie os horários de atendimento da monitoria
            {perfil === "DOCENTE" ? " e os monitores vinculados." : "."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 pt-2">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-red-800" />
                Horários das Sessões
              </h3>
            </div>

            <div className="space-y-2 max-h-40 overflow-y-auto">
              {disciplina.sessoes.length === 0 ? (
                <p className="text-xs text-slate-400 italic bg-slate-50 border border-slate-200 p-3 text-center">
                  Nenhuma sessão cadastrada para esta disciplina.
                </p>
              ) : (
                disciplina.sessoes.map((sessao, idx) => (
                  <div
                    key={sessao.id ?? idx}
                    className="flex items-center justify-between bg-slate-50 border border-slate-200 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-800">
                        {sessao.dia}
                      </span>{" "}
                      <span className="text-slate-600">({sessao.horario})</span>
                      <span className="text-slate-500 flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3" /> {sessao.local}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={!!sessao.id && removendoSessaoId === sessao.id}
                      onClick={() => handleRemoverSessao(idx, sessao.id)}
                      className="h-7 w-7 text-slate-400 hover:text-red-700 cursor-pointer"
                      title="Remover horário"
                    >
                      {sessao.id && removendoSessaoId === sessao.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </Button>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAdicionarSessao} className="space-y-2 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-600">
                    Dia da semana
                  </label>
                  <select
                    value={dia}
                    onChange={(e) => setDia(e.target.value)}
                    className="h-8 w-full rounded-md border border-input bg-white px-2.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    {DIAS_SEMANA.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-600">
                      Início
                    </label>
                    <Input
                      type="time"
                      value={horaInicio}
                      onChange={(e) => {
                        setHoraInicio(e.target.value)
                        setErroHorario("")
                      }}
                      className="h-8 text-xs px-2"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-600">
                      Término
                    </label>
                    <Input
                      type="time"
                      value={horaFim}
                      onChange={(e) => {
                        setHoraFim(e.target.value)
                        setErroHorario("")
                      }}
                      className="h-8 text-xs px-2"
                      required
                    />
                  </div>
                </div>
              </div>

              {erroHorario && (
                <p className="text-[11px] text-red-700 font-medium">
                  {erroHorario}
                </p>
              )}

              <div className="flex gap-1.5">
                <Input
                  value={local}
                  onChange={(e) => setLocal(e.target.value)}
                  placeholder="Local ou link (ex: Lab 3 - DCC ou Google Meet)"
                  className="h-8 text-xs"
                  required
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={processandoSessao}
                  className="h-8 px-3 bg-red-800 hover:bg-red-900 text-white text-xs gap-1 shrink-0 cursor-pointer"
                >
                  {processandoSessao ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  Adicionar
                </Button>
              </div>
            </form>
          </div>

          {perfil === "DOCENTE" && (
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Monitores Vinculados
                </h3>
              </div>

              {monitoresAtuais.length === 0 ? (
                <p className="text-xs text-slate-400 italic bg-slate-50 border border-slate-200 p-3 text-center">
                  Nenhum monitor vinculado a esta disciplina.
                </p>
              ) : (
                <div className="space-y-2 max-h-36 overflow-y-auto">
                  {monitoresAtuais.map((mon) => (
                    <div
                      key={mon.id}
                      className="flex items-center justify-between bg-amber-50/70 border border-amber-200 rounded-md px-3 py-2"
                    >
                      <div>
                        <p className="text-xs font-semibold text-amber-950">
                          {mon.nome}
                        </p>
                        <p className="text-[11px] text-amber-800">
                          {mon.matricula
                            ? `Matrícula: ${mon.matricula}`
                            : "Discente vinculado"}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={processandoMonitorId === mon.id}
                        onClick={() => handleRemoverMonitor(mon.id)}
                        className="h-7 text-xs border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800 gap-1.5 cursor-pointer"
                      >
                        {processandoMonitorId === mon.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <UserMinus className="w-3.5 h-3.5" />
                        )}
                        Retirar
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2 pt-1">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <Input
                    value={buscaMonitor}
                    onChange={(e) => setBuscaMonitor(e.target.value)}
                    placeholder="Pesquisar discente por nome ou matrícula..."
                    className="h-8 text-xs pl-8 pr-8"
                  />
                  {buscando && (
                    <Loader2 className="w-3.5 h-3.5 text-slate-400 animate-spin absolute right-2.5 top-2.5" />
                  )}
                </div>

                {resultadosBusca.length > 0 && (
                  <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-md divide-y divide-slate-100 bg-white shadow-sm">
                    {resultadosBusca.map((discente) => {
                      const jaVinculado = idsJaVinculados.has(discente.id)
                      return (
                        <div
                          key={discente.id}
                          className="flex items-center justify-between px-3 py-2 text-xs hover:bg-slate-50"
                        >
                          <div>
                            <p className="font-medium text-slate-800">
                              {discente.nome}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {discente.matricula
                                ? `Matrícula: ${discente.matricula}`
                                : "Sem matrícula"}
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            disabled={
                              jaVinculado || processandoMonitorId === discente.id
                            }
                            onClick={() => handleVincularMonitor(discente)}
                            className="h-7 text-xs bg-red-800 hover:bg-red-900 text-white gap-1 cursor-pointer disabled:bg-slate-200 disabled:text-slate-500"
                          >
                            {processandoMonitorId === discente.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <UserPlus className="w-3.5 h-3.5" />
                            )}
                            {jaVinculado ? "Vinculado" : "Vincular"}
                          </Button>
                        </div>
                      )
                    })}
                  </div>
                )}

                {buscaMonitor.trim().length >= 2 &&
                  !buscando &&
                  resultadosBusca.length === 0 && (
                    <p className="text-[11px] text-slate-500">
                      Nenhum discente encontrado para "{buscaMonitor}".
                    </p>
                  )}

                {erroMonitor && (
                  <p className="text-[11px] text-red-700 font-medium">
                    {erroMonitor}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}