"use client"

import { useRouter } from "next/navigation"
import { Award, GraduationCap, LogOut, User } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { createClient } from "@/utils/supabase/client"
import type { TiposUsuario } from "../types"
import type { UsuarioAtual } from "./monitorias-client"

interface TopHeaderProps {
  usuarioAtual: UsuarioAtual
  papelNaDisciplina: TiposUsuario
}

export function TopHeader({
  usuarioAtual,
  papelNaDisciplina,
}: TopHeaderProps) {
  const router = useRouter()
  const supabase = createClient()

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push("/login")
    router.refresh()
  }

  const identificacao =
    usuarioAtual.tipo_perfil === "DOCENTE"
      ? `SIAPE ${usuarioAtual.siape ?? "Não informado"}`
      : `Matrícula ${usuarioAtual.matricula ?? "Pendente"}`

  return (
    <header className="bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between gap-3 sticky top-0 z-10">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-red-800 text-white flex items-center justify-center font-bold text-xs shrink-0">
          UFJF
        </div>
        <div>
          <span className="font-bold text-slate-900 text-sm block leading-none">
            TeleMonitorias UFJF
          </span>
          <span className="text-[11px] text-slate-500">
            {identificacao}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3 ml-auto">
        {papelNaDisciplina === "DOCENTE" && (
          <Badge className="bg-red-800 hover:bg-red-800 text-white gap-1 text-[11px] hidden md:inline-flex">
            <GraduationCap className="w-3 h-3" />
            Docente
          </Badge>
        )}
        {papelNaDisciplina === "MONITOR" && (
          <Badge className="bg-amber-600 hover:bg-amber-600 text-white gap-1 text-[11px] hidden md:inline-flex">
            <Award className="w-3 h-3" />
            Monitor(a)
          </Badge>
        )}
        {papelNaDisciplina === "DISCENTE" && (
          <Badge variant="secondary" className="gap-1 text-[11px] hidden md:inline-flex">
            <User className="w-3 h-3" />
            Discente
          </Badge>
        )}

        <div className="text-right">
          <p className="text-xs font-semibold text-slate-800 leading-none hidden sm:block">
            {usuarioAtual.nome}
          </p>
          <p className="text-[11px] text-slate-500 hidden sm:block">
            {usuarioAtual.email}
          </p>
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={handleLogout}
          title="Sair"
          className="h-8 w-8 text-slate-500 hover:text-red-700 shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </Button>
      </div>
    </header>
  )
}