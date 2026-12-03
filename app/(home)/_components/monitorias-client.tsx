"use client";

import { useState } from "react";
import {
  Calendar,
  ChevronDown,
  FolderOpen,
  Lock,
  MapPin,
  MessageSquare,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TopHeader } from "./top-header";
import { SidebarDisciplinas } from "./sidebar-disciplinas";
import { AbaChat } from "./aba-chat";
import { AbaMateriais } from "./aba-materiais";
import { ModalConfigSala } from "./modal-config-monitoria";
import type {
  Disciplina,
  MaterialDidatico,
  MonitorResumo,
  TiposUsuario,
} from "../types";

export interface UsuarioAtual {
  id: string;
  nome: string;
  email?: string;
  matricula?: string | null;
  siape?: string | null;
  curso?: string | null;
  tipo_perfil: "DISCENTE" | "DOCENTE";
  comprovante_validado: boolean;
}

interface MonitoriasClientProps {
  usuarioAtual: UsuarioAtual;
  monitoriasIniciais: Disciplina[];
}

export function MonitoriasClient({
  usuarioAtual,
  monitoriasIniciais,
}: MonitoriasClientProps) {
  const [disciplinas, setDisciplinas] =
    useState<Disciplina[]>(monitoriasIniciais);
  const [codigoAtivo, setCodigoAtivo] = useState<string>(
    monitoriasIniciais[0]?.codigo ?? "",
  );
  const [abaAtiva, setAbaAtiva] = useState<string>("chat");
  const [menuDisciplinasMobile, setMenuDisciplinasMobile] = useState(false);

  if (disciplinas.length === 0) {
    return (
      <div className="h-dvh flex flex-col bg-slate-100">
        <TopHeader
          usuarioAtual={usuarioAtual}
          papelNaDisciplina={
            usuarioAtual.tipo_perfil === "DOCENTE" ? "DOCENTE" : "DISCENTE"
          }
        />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-md text-center space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              Nenhuma monitoria encontrada
            </h2>
            <p className="text-xs text-slate-600">
              Você ainda não possui disciplinas com monitoria ativa vinculadas
              ao seu perfil ({usuarioAtual.nome}).
            </p>
          </div>
        </div>
      </div>
    );
  }

  const handleAtualizarMateriais = (
    codigoDisciplina: string,
    novaLista: MaterialDidatico[],
  ) => {
    setDisciplinas((prev) =>
      prev.map((d) =>
        d.codigo === codigoDisciplina ? { ...d, materiais: novaLista } : d,
      ),
    );
  };

  const disciplinaAtual =
    disciplinas.find((d) => d.codigo === codigoAtivo) ?? disciplinas[0];

  const nomesMonitores =
    disciplinaAtual.monitoresLista && disciplinaAtual.monitoresLista.length > 0
      ? disciplinaAtual.monitoresLista.map((m) => m.nome).join(", ")
      : "Sem monitor vinculado";

  const ehMonitorDestaDisciplina = (disciplinaAtual.monitoresLista ?? []).some(
    (mon) => mon.id === usuarioAtual.id,
  );

  const papelEfetivo: TiposUsuario =
    usuarioAtual.tipo_perfil === "DOCENTE"
      ? "DOCENTE"
      : ehMonitorDestaDisciplina
        ? "MONITOR"
        : "DISCENTE";

  const podeGerenciarSala =
    papelEfetivo === "DOCENTE" || papelEfetivo === "MONITOR";

  const handleSelectDisciplina = (codigo: string) => {
    setCodigoAtivo(codigo);
    const proxima = disciplinas.find((d) => d.codigo === codigo);
    const monitorNaProxima = (proxima?.monitoresLista ?? []).some(
      (mon) => mon.id === usuarioAtual.id,
    );

    if (
      abaAtiva === "privado" &&
      usuarioAtual.tipo_perfil !== "DOCENTE" &&
      !monitorNaProxima
    ) {
      setAbaAtiva("chat");
    }
  };

  const handleAtualizarSessoes = (
    codigoDisciplina: string,
    novasSessoes: { dia: string; horario: string; local: string }[],
  ) => {
    setDisciplinas((prev) =>
      prev.map((d) =>
        d.codigo === codigoDisciplina ? { ...d, sessoes: novasSessoes } : d,
      ),
    );
  };

  const handleAtualizarMonitores = (
    codigoDisciplina: string,
    novaLista: MonitorResumo[],
  ) => {
    setDisciplinas((prev) =>
      prev.map((d) =>
        d.codigo === codigoDisciplina ? { ...d, monitoresLista: novaLista } : d,
      ),
    );
  };

  return (
    <div className="h-dvh overflow-hidden flex flex-col bg-slate-100">
      <TopHeader usuarioAtual={usuarioAtual} papelNaDisciplina={papelEfetivo} />

      <div className="flex-1 min-h-0 flex flex-col md:flex-row max-w-7xl w-full mx-auto overflow-hidden">
        <SidebarDisciplinas
          disciplinas={disciplinas}
          codigoAtivo={disciplinaAtual.codigo}
          papelNaDisciplina={papelEfetivo}
          usuarioAtualId={usuarioAtual.id}
          abertaMobile={menuDisciplinasMobile}
          onCloseMobile={() => setMenuDisciplinasMobile(false)}
          onSelectDisciplina={handleSelectDisciplina}
        />

        <main className="flex-1 min-h-0 flex flex-col bg-slate-50 min-w-0">
          <div className="bg-white border-b border-slate-200 px-4 py-3 md:px-6 md:py-4 space-y-2 md:space-y-3 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => setMenuDisciplinasMobile(true)}
                  className="md:pointer-events-none flex items-center gap-1.5 text-left group cursor-pointer md:cursor-default max-w-full"
                >
                  <h1 className="text-base sm:text-lg md:text-xl font-bold text-slate-900 truncate group-hover:text-red-800 md:group-hover:text-slate-900 transition-colors">
                    {disciplinaAtual.codigo} — {disciplinaAtual.nome}
                  </h1>
                  <span className="md:hidden inline-flex items-center justify-center w-6 h-6 rounded-md bg-slate-100 text-slate-700 shrink-0">
                    <ChevronDown className="w-4 h-4" />
                  </span>
                </button>

                <p className="hidden md:block text-xs text-slate-600 mt-1">
                  <span className="font-medium">
                    Docente Coordenador: {disciplinaAtual.docente}
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {nomesMonitores ? (
                  <span className="text-xs text-amber-900 py-1 px-2.5 hidden sm:inline">
                    Monitor(a): {nomesMonitores}
                  </span>
                ) : (
                  <span className="text-xs text-slate-500 py-1 px-2.5 hidden sm:inline">
                    Sem monitor vinculado
                  </span>
                )}

                {podeGerenciarSala && (
                  <ModalConfigSala
                    disciplina={disciplinaAtual}
                    perfil={papelEfetivo}
                    onAtualizarSessoes={handleAtualizarSessoes}
                    onAtualizarMonitores={handleAtualizarMonitores}
                  />
                )}
              </div>
            </div>

            <div className="py-2 flex flex-wrap items-center gap-x-6 gap-y-1.5 text-xs">
              <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-red-800" />
                Sessões de Monitoria:
              </span>
              {disciplinaAtual.sessoes.length > 0 ? (
                disciplinaAtual.sessoes.map((p, idx) => (
                  <span
                    key={idx}
                    className="text-slate-600 flex items-center gap-1"
                  >
                    <strong>{p.dia}</strong> ({p.horario}) •{" "}
                    <span className="inline-flex items-center gap-0.5 text-slate-500">
                      <MapPin className="w-3 h-3" /> {p.local}
                    </span>
                  </span>
                ))
              ) : (
                <span className="text-slate-400 italic">
                  Nenhum horário cadastrado para esta disciplina.
                </span>
              )}
            </div>
          </div>

          <Tabs
            value={abaAtiva}
            onValueChange={setAbaAtiva}
            className="flex-1 min-h-0 flex flex-col"
          >
            <div className="flex-1 min-h-0 flex flex-col border border-slate-200 bg-white overflow-hidden shadow-xs">
              <TabsList className="w-full h-11 p-0 bg-slate-100 border-b border-slate-200 rounded-none flex items-stretch justify-start shrink-0">
                <TabsTrigger
                  value="chat"
                  className="flex-1 sm:flex-none sm:px-6 h-full rounded-none border-r gap-2 text-xs font-semibold text-slate-600 transition-colors cursor-pointer data-[state=active]:bg-red-800 data-[state=active]:text-white data-[state=active]:shadow-none"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Chat
                </TabsTrigger>

                <TabsTrigger
                  value="materiais"
                  className="flex-1 sm:flex-none sm:px-6 h-full rounded-none border-r gap-2 text-xs font-semibold text-slate-600 transition-colors cursor-pointer data-[state=active]:bg-red-800 data-[state=active]:text-white data-[state=active]:shadow-none"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  Materiais ({(disciplinaAtual.materiais ?? []).length})
                </TabsTrigger>

                {podeGerenciarSala && (
                  <TabsTrigger
                    value="privado"
                    className="flex-1 sm:flex-none sm:px-6 h-full rounded-none border-r gap-2 text-xs font-semibold text-red-800 transition-colors cursor-pointer data-[state=active]:bg-red-800 data-[state=active]:text-white data-[state=active]:shadow-none"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Privado (Docente & Monitor)
                  </TabsTrigger>
                )}
              </TabsList>

              <TabsContent
                value="chat"
                className="flex-1 min-h-0 flex flex-col m-0 bg-white focus-visible:outline-none"
              >
                <AbaChat
                  canalId={disciplinaAtual.canais?.PUBLICO ?? null}
                  idsMonitores={(disciplinaAtual.monitoresLista ?? []).map(
                    (m) => m.id,
                  )}
                  placeholder={`Enviar mensagem pública em ${disciplinaAtual.codigo}...`}
                  emptyMessage="Nenhuma dúvida enviada. Seja o primeiro a perguntar!"
                />
              </TabsContent>

              <TabsContent
                value="materiais"
                className="flex-1 min-h-0 flex flex-col m-0 bg-white focus-visible:outline-none"
              >
                <AbaMateriais
                  monitoriaId={disciplinaAtual.id}
                  materiais={disciplinaAtual.materiais ?? []}
                  podeGerenciarSala={podeGerenciarSala}
                  onAtualizarMateriais={(novaLista) =>
                    handleAtualizarMateriais(disciplinaAtual.codigo, novaLista)
                  }
                />
              </TabsContent>

              {podeGerenciarSala && (
                <TabsContent
                  value="privado"
                  className="flex-1 min-h-0 flex flex-col m-0 bg-white focus-visible:outline-none"
                >
                  <AbaChat
                    canalId={disciplinaAtual.canais?.PRIVADO ?? null}
                    idsMonitores={(disciplinaAtual.monitoresLista ?? []).map(
                      (m) => m.id,
                    )}
                    isPrivado
                    placeholder="Mensagem privada entre Docente e Monitor..."
                    emptyMessage="Nenhuma mensagem privada neste canal."
                  />
                </TabsContent>
              )}
            </div>
          </Tabs>
        </main>
      </div>
    </div>
  );
}
