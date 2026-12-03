"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FileText,
  Upload,
  CheckCircle2,
  X,
  ArrowRight,
  ArrowLeft,
  Loader2,
  IdCard,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/utils/supabase/client";

interface DadosComprovanteExtraidos {
  matricula: string;
  semestre?: string | null;
  disciplinas: {
    codigo: string;
    nome: string;
  }[];
}

function PrimeiroAcessoConteudo() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const modoAtualizacao = searchParams.get("atualizar") === "true";
  const supabase = createClient();

  const [usuario, setUsuario] = useState<{
    id: string;
    nome: string;
    email: string;
  } | null>(null);

  const [arquivo, setArquivo] = useState<{
    file: File;
    nome: string;
    tamanho: string;
  } | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [erroExtracao, setErroExtracao] = useState<string | null>(null);
  const [dadosExtraidos, setDadosExtraidos] =
    useState<DadosComprovanteExtraidos | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) {
        router.replace("/login");
        return;
      }

      const nomeCompleto: string =
        user.user_metadata?.full_name ||
        user.email?.split("@")[0] ||
        "Estudante UFJF";

      setUsuario({
        id: user.id,
        nome: nomeCompleto,
        email: user.email ?? "",
      });
    });
  }, [router, supabase]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const tamanhoKb = Math.max(1, Math.round(file.size / 1024));
    setArquivo({
      file,
      nome: file.name,
      tamanho: `${tamanhoKb} KB`,
    });
    setDadosExtraidos(null);
    setErroExtracao(null);
    setIsProcessing(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/processar-comprovante", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        setErroExtracao(data.error || "Não foi possível ler este comprovante.");
        return;
      }

      setDadosExtraidos({
        matricula: data.matricula ?? "Não identificada",
        semestre: data.semestre ?? null,
        disciplinas: Array.isArray(data.disciplinas) ? data.disciplinas : [],
      });
    } catch {
      setErroExtracao("Erro de conexão ao processar o PDF do comprovante.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteFile = () => {
    setArquivo(null);
    setDadosExtraidos(null);
    setErroExtracao(null);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!dadosExtraidos) return;
    window.location.href = "/";
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-8">
      <Card className="w-full max-w-lg shadow-sm">
        <CardHeader className="border-b pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div>
                <CardTitle className="text-lg">
                  {modoAtualizacao
                    ? "Atualizar Comprovante de Matrícula"
                    : `Olá, ${usuario?.nome ?? "Carregando..."}!`}
                </CardTitle>
                <CardDescription>{usuario?.email}</CardDescription>
              </div>
            </div>
            <Badge variant="outline" className="text-xs">
              Discente
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label>Comprovante de Matrícula (PDF emitido pelo SIGA)</Label>

              {!arquivo ? (
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-lg p-8 cursor-pointer hover:bg-slate-100/70 transition">
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    className="hidden"
                    onChange={handleFileChange}
                    disabled={isProcessing}
                  />
                  <div className="flex flex-col items-center text-center gap-1.5 text-slate-500">
                    <Upload className="w-7 h-7 text-slate-600" />
                    <span className="text-sm font-medium text-slate-700">
                      Clique para selecionar o PDF do comprovante
                    </span>
                    <span className="text-xs max-w-sm">
                      Identificaremos automaticamente sua matrícula e
                      liberaremos as salas das disciplinas ativas
                    </span>
                  </div>
                </label>
              ) : (
                <div className="flex items-center justify-between border border-slate-200 bg-slate-50 rounded-lg px-3.5 py-3">
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    <FileText className="w-5 h-5 text-red-800 shrink-0" />
                    <div className="truncate">
                      <p className="text-sm font-medium text-slate-800 truncate">
                        {arquivo.nome}
                      </p>
                      <p className="text-xs text-slate-500">
                        {arquivo.tamanho}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={isProcessing}
                    onClick={handleDeleteFile}
                    title="Remover arquivo"
                    className="shrink-0 text-slate-500 hover:text-red-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>

            {isProcessing && (
              <div className="flex items-center justify-center gap-2.5 bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs text-slate-600">
                <Loader2 className="w-4 h-4 animate-spin text-red-800" />
                <span>
                  Lendo comprovante do SIGA e extraindo disciplinas...
                </span>
              </div>
            )}

            {erroExtracao && (
              <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg p-3.5 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
                <span>{erroExtracao}</span>
              </div>
            )}

            {dadosExtraidos && (
              <div className="space-y-3 bg-emerald-50/70 border border-emerald-200 rounded-lg p-4">
                <div className="flex items-center justify-between text-xs text-emerald-900 border-b border-emerald-200/80 pb-2.5">
                  <span className="font-medium flex items-center gap-1.5">
                    <IdCard className="w-4 h-4 text-emerald-700" />
                    Matrícula identificada:
                  </span>
                  <span className="font-mono font-semibold bg-white px-2 py-0.5 rounded border border-emerald-200">
                    {dadosExtraidos.matricula}
                  </span>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-emerald-800 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {dadosExtraidos.disciplinas.length} disciplina(s)
                    vinculada(s)
                    {dadosExtraidos.semestre
                      ? ` para ${dadosExtraidos.semestre}`
                      : ""}
                    :
                  </p>
                  {dadosExtraidos.disciplinas.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {dadosExtraidos.disciplinas.map((disc) => (
                        <Badge
                          key={disc.codigo}
                          variant="secondary"
                          className="bg-white border-emerald-200 text-slate-700"
                        >
                          {disc.codigo} - {disc.nome}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-emerald-900/80">
                      Nenhuma disciplina ativa encontrada neste PDF.
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="flex gap-2">
              {modoAtualizacao && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push("/")}
                  className="h-11 gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Voltar
                </Button>
              )}

              <Button
                type="submit"
                disabled={!dadosExtraidos || isProcessing}
                className="flex-1 h-11 bg-red-800 hover:bg-red-900 text-white gap-2 cursor-pointer"
              >
                {isProcessing
                  ? "Processando PDF..."
                  : modoAtualizacao
                    ? "Confirmar Atualização"
                    : "Acessar Minhas Monitorias"}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function PrimeiroAcessoPage() {
  return (
    <Suspense fallback={null}>
      <PrimeiroAcessoConteudo />
    </Suspense>
  );
}