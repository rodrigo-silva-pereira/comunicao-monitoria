import { NextResponse } from "next/server";
import { extractText } from "unpdf";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";

interface DisciplinaExtraida {
  codigo: string;
  turma: string;
  nome: string;
  professor: string;
}

const DOIS_DIAS_EM_MS = 2 * 24 * 60 * 60 * 1000;

const MESES_PT: Record<string, string> = {
  jan: "01",
  fev: "02",
  mar: "03",
  abr: "04",
  mai: "05",
  jun: "06",
  jul: "07",
  ago: "08",
  set: "09",
  out: "10",
  nov: "11",
  dez: "12",
};

function validarDataEmissaoRecente(textoCompleto: string) {
  const matchesTexto = Array.from(
    textoCompleto.matchAll(
      /\b(\d{1,2})\s+(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\.?\s+(20\d{2})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?\b/gi,
    ),
  );

  let dia: string;
  let mes: string;
  let ano: string;
  let hora = "00";
  let minuto = "00";
  let segundo = "00";

  if (matchesTexto.length > 0) {
    const ultima = matchesTexto[matchesTexto.length - 1];
    dia = ultima[1].padStart(2, "0");
    mes = MESES_PT[ultima[2].toLowerCase()];
    ano = ultima[3];
    hora = ultima[4] ?? "00";
    minuto = ultima[5] ?? "00";
    segundo = ultima[6] ?? "00";
  } else {
    const matchesNumerico = Array.from(
      textoCompleto.matchAll(
        /\b(\d{2})\/(\d{2})\/(20\d{2})(?:\s*(?:às|as|-)?\s*(\d{2}):(\d{2})(?::(\d{2}))?)?\b/gi,
      ),
    );

    if (matchesNumerico.length === 0) {
      throw new Error(
        "Data de emissão não encontrada no rodapé do comprovante.",
      );
    }

    const ultima = matchesNumerico[matchesNumerico.length - 1];
    dia = ultima[1];
    mes = ultima[2];
    ano = ultima[3];
    hora = ultima[4] ?? "00";
    minuto = ultima[5] ?? "00";
    segundo = ultima[6] ?? "00";
  }

  const dataEmissao = new Date(
    `${ano}-${mes}-${dia}T${hora}:${minuto}:${segundo}-03:00`,
  );

  if (Number.isNaN(dataEmissao.getTime())) {
    throw new Error("Data de emissão inválida no rodapé do comprovante.");
  }

  const diferencaMs = Date.now() - dataEmissao.getTime();

  if (diferencaMs < -5 * 60 * 1000) {
    throw new Error("A data de emissão do comprovante está no futuro.");
  }

  if (diferencaMs > DOIS_DIAS_EM_MS) {
    throw new Error(
      `Comprovante expirado (emitido em ${dia}/${mes}/${ano} às ${hora}:${minuto}). Envie um documento emitido há no máximo 2 dias no SIGA.`,
    );
  }
}

function extrairDadosSiga(textoCompleto: string) {
  validarDataEmissaoRecente(textoCompleto);

  const matchMatricula =
    textoCompleto.match(/Matr[íi]cula\s*:?\s*(\d{8,10}[A-Z]?)/i) ??
    textoCompleto.match(/\b(20\d{7}[A-Z]?)\b/);

  if (!matchMatricula) {
    throw new Error("Matrícula não encontrada no comprovante.");
  }
  const matricula = matchMatricula[1].trim().toUpperCase();

  const textoLimpoSemestre = textoCompleto.replace(/[\u00A0\s]+/g, " ");

  const matchSemestre =
    textoLimpoSemestre.match(
      /(?<!\d)(20\d{2})\s*[./-]\s*([1-4])\s*Per[íi]odo/i,
    ) ??
    textoLimpoSemestre.match(
      /Per[íi]odo\s*:?\s*(20\d{2})\s*[./-]\s*([1-4])(?!\d)/i,
    ) ??
    textoLimpoSemestre.match(/(?<!\d)(20\d{2})\s*\/\s*([1-4])(?!\d)/);

  if (!matchSemestre) {
    throw new Error("Semestre não encontrado no comprovante.");
  }
  const semestre = `${matchSemestre[1]}.${matchSemestre[2]}`;

  const matchCurso = textoCompleto.match(
    /^(?:[A-ZÀ-Ú]+[ \t]+)?\d{1,3}[A-Z]?[ \t]*-[ \t]*([A-ZÀ-Ú][A-ZÀ-Ú \t]+?)[ \t]*$/m,
  );
  if (!matchCurso) {
    throw new Error("Curso não encontrado no comprovante.");
  }
  const curso = matchCurso[1].trim();

  const indiceTabela = textoCompleto.search(
    /\bDisciplina\b[\s\S]{0,60}\bProfessor\b/i,
  );
  const textoTabela =
    indiceTabela !== -1 ? textoCompleto.slice(indiceTabela) : textoCompleto;

  const textoNormalizado = textoTabela.replace(/\s+/g, " ");

  const regexBloco =
    /\b([A-Z]{3}\d{3})\s+([A-Z])(?:\s*[-–]\s*|\s*)(.+?)\s+(?=(?:SEG|TER|QUA|QUI|SEX|S[ÁA]B)[.,]?\s+\d{2}:\d{2})/g;

  const mapaDisciplinas = new Map<string, DisciplinaExtraida>();

  for (const match of textoNormalizado.matchAll(regexBloco)) {
    const codigo = match[1].toUpperCase();
    const turma = match[2].toUpperCase();
    const miolo = match[3].trim();

    const subMatchColado = miolo.match(
      /^(.+?)\s+([A-Z]{3}\d{3})\s+([A-Z])(?:\s*[-–]\s*|\s*)(.+)$/,
    );

    if (subMatchColado) {
      const nome1 = limparNomeDisciplina(subMatchColado[1]);
      const cod2 = subMatchColado[2].toUpperCase();
      const turma2 = subMatchColado[3].toUpperCase();
      const resto2 = subMatchColado[4].trim();

      const nome2 = limparNomeDisciplina(resto2);

      if (!mapaDisciplinas.has(codigo)) {
        mapaDisciplinas.set(codigo, {
          codigo,
          turma,
          nome: nome1,
          professor: "",
        });
      }
      if (!mapaDisciplinas.has(cod2)) {
        mapaDisciplinas.set(cod2, {
          codigo: cod2,
          turma: turma2,
          nome: nome2,
          professor: "",
        });
      }
      continue;
    }

    const { nomeDisciplina, nomeProfessor } =
      separarDisciplinaEProfessor(miolo);

    if (!mapaDisciplinas.has(codigo)) {
      mapaDisciplinas.set(codigo, {
        codigo,
        turma,
        nome: nomeDisciplina,
        professor: nomeProfessor,
      });
    }
  }

  if (mapaDisciplinas.size === 0) {
    throw new Error(
      "Nenhuma disciplina no padrão UFJF foi encontrada na tabela do PDF.",
    );
  }

  return {
    matricula,
    curso,
    semestre,
    disciplinas: Array.from(mapaDisciplinas.values()),
  };
}

function limparNomeDisciplina(texto: string): string {
  return texto.replace(/^[-–\s]+|[-–\s]+$/g, "").trim();
}

function separarDisciplinaEProfessor(miolo: string): {
  nomeDisciplina: string;
  nomeProfessor: string;
} {
  const semHorarios = miolo
    .replace(/\b(?:SEG|TER|QUA|QUI|SEX|S[ÁA]B)[.,]?\s+\d{2}:\d{2}\b/g, "")
    .replace(/\bS\.\d+\s*-\s*[A-Z]+\b/g, "")
    .replace(/\s+/g, " ")
    .trim();

  const palavras = semHorarios.split(" ");

  const preposicoesDisciplina = new Set([
    "DE",
    "DA",
    "DO",
    "DAS",
    "DOS",
    "E",
    "A",
    "O",
    "EM",
    "PARA",
    "COM",
    "NO",
    "NA",
  ]);
  const romanos = new Set(["I", "II", "III", "IV", "V"]);

  for (let i = palavras.length - 1; i >= 1; i--) {
    if (romanos.has(palavras[i])) {
      return {
        nomeDisciplina: palavras.slice(0, i + 1).join(" "),
        nomeProfessor: palavras.slice(i + 1).join(" "),
      };
    }
  }

  if (palavras.length >= 4) {
    let corte = palavras.length - 2;
    while (
      corte > 2 &&
      (preposicoesDisciplina.has(palavras[corte - 1]) ||
        preposicoesDisciplina.has(palavras[corte]))
    ) {
      corte--;
    }
    if (
      palavras.length >= 5 &&
      !preposicoesDisciplina.has(palavras[palavras.length - 3]) &&
      !preposicoesDisciplina.has(palavras[palavras.length - 4])
    ) {
      corte = palavras.length - 3;
    }

    return {
      nomeDisciplina: palavras.slice(0, corte).join(" "),
      nomeProfessor: palavras.slice(corte).join(" "),
    };
  }

  return {
    nomeDisciplina: semHorarios,
    nomeProfessor: "",
  };
}

export async function POST(request: Request) {
  try {
    const supabaseUser = await createClient();
    const {
      data: { user },
    } = await supabaseUser.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file || file.type !== "application/pdf") {
      return NextResponse.json(
        { error: "Envie um arquivo PDF válido." },
        { status: 400 },
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const pdfBytes = new Uint8Array(arrayBuffer);
    const { text } = await extractText(pdfBytes, { mergePages: true });

    if (!text?.trim()) {
      return NextResponse.json(
        { error: "Não foi possível ler texto deste PDF." },
        { status: 422 },
      );
    }

    const dados = extrairDadosSiga(text);

    const supabaseAdmin = createSupabaseAdmin(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_SECRET_SUPABASE_KEY!,
    );

    const { data: usuarioExistente, error: errBuscaUser } = await supabaseAdmin
      .from("usuarios")
      .select("matricula")
      .eq("id", user.id)
      .single();

    if (errBuscaUser && errBuscaUser.code !== "PGRST116") {
      throw errBuscaUser;
    }

    if (
      usuarioExistente?.matricula &&
      usuarioExistente.matricula.trim().toUpperCase() !== dados.matricula
    ) {
      return NextResponse.json(
        {
          error: `A matrícula do comprovante (${dados.matricula}) diverge da matrícula já vinculada à sua conta (${usuarioExistente.matricula}).`,
        },
        { status: 403 },
      );
    }

    const caminhoArquivo = `${user.id}/comprovante_${dados.semestre.replace(".", "_")}.pdf`;

    const { error: errUpload } = await supabaseAdmin.storage
      .from("comprovantes-matricula")
      .upload(caminhoArquivo, pdfBytes, {
        contentType: "application/pdf",
        upsert: true,
      });

    if (errUpload) {
      throw new Error(
        `Erro ao salvar comprovante no Storage: ${errUpload.message}`,
      );
    }

    const { data: urlData } = supabaseAdmin.storage
      .from("comprovantes-matricula")
      .getPublicUrl(caminhoArquivo);

    const disciplinasIds: string[] = [];

    for (const disc of dados.disciplinas) {
      const { data: discSalva, error: errDisc } = await supabaseAdmin
        .from("disciplinas")
        .upsert(
          {
            codigo: disc.codigo,
            nome: disc.nome,
          },
          { onConflict: "codigo" },
        )
        .select("id")
        .single();

      if (errDisc) throw errDisc;
      if (discSalva) disciplinasIds.push(discSalva.id);
    }

    if (disciplinasIds.length > 0) {
      const registrosMatricula = disciplinasIds.map((disciplina_id) => ({
        discente_id: user.id,
        disciplina_id,
        semestre: dados.semestre,
      }));

      const { error: errMat } = await supabaseAdmin
        .from("matriculas")
        .upsert(registrosMatricula, {
          onConflict: "discente_id,disciplina_id",
        });

      if (errMat) throw errMat;
    }

    const { error: errUser } = await supabaseAdmin
      .from("usuarios")
      .update({
        matricula: dados.matricula,
        curso: dados.curso,
        comprovante_validado: true,
        comprovante_matricula_url: urlData.publicUrl,
      })
      .eq("id", user.id);

    if (errUser) throw errUser;

    return NextResponse.json({
      sucesso: true,
      comprovante_matricula_url: urlData.publicUrl,
      ...dados,
    });
  } catch (err: any) {
    console.error("Erro ao processar comprovante:", err);
    const mensagem = err?.message || "Erro interno ao processar comprovante.";
    const status =
      mensagem.includes("expirado") ||
      mensagem.includes("não encontrada") ||
      mensagem.includes("inválida") ||
      mensagem.includes("futuro")
        ? 400
        : 500;

    return NextResponse.json({ error: mensagem }, { status });
  }
}
