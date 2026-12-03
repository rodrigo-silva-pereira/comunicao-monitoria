import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { MonitoriasClient } from "./_components/monitorias-client";
import type { Disciplina } from "./types";
import { connection } from "next/server";

export const instant = false;

export default async function HomePage() {
  await connection();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const email = user.email?.toLowerCase().trim() ?? "";
  const ehInstitucional =
    email.endsWith("@estudante.ufjf.br") || email.endsWith("@ufjf.br");

  if (!ehInstitucional) {
    await supabase.auth.signOut();
    redirect("/login?erro=dominio_invalido");
  }

  const { data: perfil } = await supabase
    .from("usuarios")
    .select("*")
    .eq("id", user.id)
    .single();

  if (
    !perfil ||
    (perfil.tipo_perfil === "DISCENTE" && !perfil.comprovante_validado)
  ) {
    redirect("/primeiro-acesso");
  }

  const usuarioAtual = {
    ...perfil,
    email: user.email,
  };

  let queryMonitorias = supabase.from("monitorias").select(`
      id,
      descricao,
      disciplina:disciplinas ( id, codigo, nome, descricao ),
      docente:usuarios!monitorias_docente_id_fkey ( id, nome, siape ),
      monitores:monitoria_monitores (
        discente:usuarios ( id, nome, matricula )
      ),
      sessoes:sessoes_monitoria ( id, dia_semana, horario_inicio, horario_fim, local_ou_link ),
      materiais:materiais_didaticos ( id, titulo, descricao, arquivo_url, publicado_em, autor_id, autor:usuarios!materiais_didaticos_autor_id_fkey ( nome, tipo_perfil ) ),
      canais:canais_mensagem ( id, tipo_canal )
    `);

  if (perfil.tipo_perfil === "DOCENTE") {
    queryMonitorias = queryMonitorias.eq("docente_id", user.id);
  } else {
    const [{ data: minhasMatriculas }, { data: minhasMonitorias }] =
      await Promise.all([
        supabase
          .from("matriculas")
          .select("disciplina_id")
          .eq("discente_id", user.id),
        supabase
          .from("monitoria_monitores")
          .select("monitoria_id")
          .eq("discente_id", user.id),
      ]);

    const idsDisciplinas = (minhasMatriculas ?? []).map((m) => m.disciplina_id);
    const idsMonitorias = (minhasMonitorias ?? []).map((m) => m.monitoria_id);

    if (idsDisciplinas.length === 0 && idsMonitorias.length === 0) {
      return (
        <MonitoriasClient usuarioAtual={usuarioAtual} monitoriasIniciais={[]} />
      );
    }

    const filtros: string[] = [];
    if (idsDisciplinas.length > 0) {
      filtros.push(`disciplina_id.in.(${idsDisciplinas.join(",")})`);
    }
    if (idsMonitorias.length > 0) {
      filtros.push(`id.in.(${idsMonitorias.join(",")})`);
    }

    queryMonitorias = queryMonitorias.or(filtros.join(","));
  }

  const { data: monitorias, error } = await queryMonitorias;

  if (error) {
    console.error("Erro ao carregar monitorias:", error.message);
  }

  const monitoriasFormatadas: Disciplina[] = (monitorias ?? []).map(
    (m: any) => {
      const disc = Array.isArray(m.disciplina) ? m.disciplina[0] : m.disciplina;
      const doc = Array.isArray(m.docente) ? m.docente[0] : m.docente;

      const listaMonitores = (m.monitores ?? [])
        .map((item: any) =>
          Array.isArray(item.discente) ? item.discente[0] : item.discente,
        )
        .filter(Boolean);

      const canaisLista = Array.isArray(m.canais) ? m.canais : [];
      const canalPublico = canaisLista.find(
        (c: any) => c.tipo_canal === "PUBLICO",
      );
      const canalPrivado = canaisLista.find(
        (c: any) => c.tipo_canal === "PRIVADO",
      );

      return {
        id: m.id,
        codigo: disc?.codigo ?? "SEM-COD",
        nome: disc?.nome ?? "Disciplina sem nome",
        docente: doc?.nome ?? "Docente não definido",
        monitoresLista: listaMonitores,
        canais: {
          PUBLICO: canalPublico?.id ?? null,
          PRIVADO: canalPrivado?.id ?? null,
        },
        materiais: (m.materiais ?? [])
          .slice()
          .sort(
            (a: any, b: any) =>
              new Date(b.publicado_em).getTime() -
              new Date(a.publicado_em).getTime(),
          ),
        sessoes: (m.sessoes ?? []).map((s: any) => ({
          id: s.id,
          dia: s.dia_semana,
          horario: `${String(s.horario_inicio).slice(0, 5)} - ${String(s.horario_fim).slice(0, 5)}`,
          local: s.local_ou_link,
        })),
      };
    },
  );

  return (
    <MonitoriasClient
      usuarioAtual={usuarioAtual}
      monitoriasIniciais={monitoriasFormatadas}
    />
  );
}
