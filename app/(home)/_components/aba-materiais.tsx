"use client"

import { useState } from "react"
import { Download, FileText, Loader2, Trash2, Upload, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { MaterialDidatico } from "../types"

interface AbaMateriaisProps {
  monitoriaId?: string
  materiais: MaterialDidatico[]
  podeGerenciarSala: boolean
  onAtualizarMateriais: (novaLista: MaterialDidatico[]) => void
}

export function AbaMateriais({
  monitoriaId,
  materiais,
  podeGerenciarSala,
  onAtualizarMateriais,
}: AbaMateriaisProps) {
  const [arquivoSelecionado, setArquivoSelecionado] = useState<File | null>(null)
  const [tituloMaterial, setTituloMaterial] = useState("")
  const [descricaoMaterial, setDescricaoMaterial] = useState("")
  const [enviando, setEnviando] = useState(false)
  const [removendoId, setRemovendoId] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const handleSelecionarArquivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setArquivoSelecionado(file)
    setTituloMaterial(file.name.replace(/\.[^/.]+$/, ""))
    setErro(null)
  }

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!monitoriaId || !arquivoSelecionado || !tituloMaterial.trim() || enviando) {
      return
    }

    setEnviando(true)
    setErro(null)

    try {
      const formData = new FormData()
      formData.append("monitoriaId", monitoriaId)
      formData.append("titulo", tituloMaterial.trim())
      formData.append("descricao", descricaoMaterial.trim())
      formData.append("arquivo", arquivoSelecionado)

      const res = await fetch("/api/materiais", {
        method: "POST",
        body: formData,
      })

      const data = await res.json()
      if (!res.ok) {
        setErro(data.error ?? "Erro ao publicar material.")
        return
      }

      if (data.material) {
        onAtualizarMateriais([data.material, ...materiais])
      }

      setArquivoSelecionado(null)
      setTituloMaterial("")
      setDescricaoMaterial("")
    } catch {
      setErro("Falha de rede ao enviar o arquivo.")
    } finally {
      setEnviando(false)
    }
  }

  const handleRemoverMaterial = async (materialId: string) => {
    setRemovendoId(materialId)
    setErro(null)

    try {
      const res = await fetch("/api/materiais", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ materialId }),
      })

      const data = await res.json()
      if (!res.ok) {
        setErro(data.error ?? "Não foi possível excluir o material.")
        return
      }

      onAtualizarMateriais(materiais.filter((m) => m.id !== materialId))
    } catch {
      setErro("Falha de rede ao excluir material.")
    } finally {
      setRemovendoId(null)
    }
  }

  const extrairDetalhesArquivo = (url: string) => {
    try {
      const pathname = new URL(url).pathname
      const segmentoFinal = decodeURIComponent(pathname.split("/").pop() ?? "arquivo")
      const nomeLimpo = segmentoFinal.replace(/^\d+-/, "")
      const partes = nomeLimpo.split(".")
      const ext = partes.length > 1 ? partes.pop()!.toLowerCase() : "arq"
      return { nomeArquivo: nomeLimpo, tipo: ext }
    } catch {
      return { nomeArquivo: "material-anexado", tipo: "arq" }
    }
  }

  return (
    <div className="flex-1 min-h-0 bg-white p-5 space-y-5 overflow-y-auto">
      {podeGerenciarSala ? (
        <form
          onSubmit={handleSubmit}
          className="border border-slate-200 bg-slate-50/80 p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              Nova Publicação de Material
            </span>
          </div>

          {!arquivoSelecionado ? (
            <label className="flex items-center justify-center gap-2.5 border-2 border-dashed border-slate-300 bg-white rounded-lg py-4 px-4 cursor-pointer hover:border-red-800/50 hover:bg-red-50/20 transition">
              <input
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.zip,.png,.jpg,.jpeg"
                className="hidden"
                onChange={handleSelecionarArquivo}
              />
              <Upload className="w-4 h-4 text-red-800" />
              <span className="text-xs font-medium text-slate-700">
                Selecionar material didático (PDF, Slides, Listas, ZIP...)
              </span>
            </label>
          ) : (
            <div className="space-y-3 bg-white border border-slate-200 rounded-lg p-3.5">
              <div className="flex items-center justify-between bg-slate-50 border border-slate-200/80 rounded-md px-3 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-red-800 shrink-0" />
                  <span className="text-xs font-medium text-slate-700 truncate">
                    {arquivoSelecionado.name}
                  </span>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    ({Math.max(1, Math.round(arquivoSelecionado.size / 1024))} KB)
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={enviando}
                  onClick={() => {
                    setArquivoSelecionado(null)
                    setTituloMaterial("")
                  }}
                  className="h-6 w-6 text-slate-400 hover:text-red-700 cursor-pointer"
                  title="Remover anexo"
                >
                  <X className="w-3.5 h-3.5" />
                </Button>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600">
                  Título do material (editável)
                </label>
                <Input
                  value={tituloMaterial}
                  onChange={(e) => setTituloMaterial(e.target.value)}
                  placeholder="Ex: Lista 04 - Diagrama de Sequência"
                  className="h-8 text-xs"
                  disabled={enviando}
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600">
                  Descrição ou orientações para a turma (opcional)
                </label>
                <textarea
                  value={descricaoMaterial}
                  onChange={(e) => setDescricaoMaterial(e.target.value)}
                  placeholder="Escreva uma breve explicação sobre o conteúdo deste material..."
                  rows={2}
                  disabled={enviando}
                  className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-xs shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
                />
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  disabled={!tituloMaterial.trim() || !monitoriaId || enviando}
                  className="bg-red-800 hover:bg-red-900 text-white text-xs gap-1.5 cursor-pointer"
                >
                  {enviando ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  {enviando ? "Publicando..." : "Publicar na Disciplina"}
                </Button>
              </div>
            </div>
          )}

          {erro && (
            <p className="text-xs text-red-700 font-medium">{erro}</p>
          )}
        </form>
      ) : (
        <div className="text-[11px] text-slate-500 flex items-center gap-2">
          Apenas o monitor vinculado ou o docente orientador podem publicar novos materiais nesta disciplina.
        </div>
      )}

      <div className="space-y-3">
        {materiais.length === 0 ? (
          <p className="text-center text-sm text-slate-400 py-10">
            Nenhum material publicado nesta disciplina.
          </p>
        ) : (
          materiais.map((mat) => {
            const { nomeArquivo, tipo } = extrairDetalhesArquivo(mat.arquivo_url)
            const dataFormatada = mat.publicado_em
              ? new Date(mat.publicado_em).toLocaleDateString("pt-BR")
              : "Recente"

            return (
              <article
                key={mat.id}
                className="border border-slate-200 rounded-none p-4 bg-white hover:border-slate-300 transition space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {mat.titulo}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                      <span>
                        Publicado por{" "}
                        <strong className="font-medium text-slate-700">
                          {mat.autor?.nome ?? "Docente / Monitor"}
                        </strong>
                      </span>
                      {mat.autor?.tipo_perfil && (
                        <span className="rounded bg-slate-100 border border-slate-200/80 px-1.5 py-0.2 text-[10px] font-medium text-slate-600">
                          {mat.autor.tipo_perfil === "DOCENTE" ? "Docente" : "Monitor"}
                        </span>
                      )}
                      <span>•</span>
                      <span>
                        em{" "}
                        <strong className="font-medium text-slate-700">
                          {dataFormatada}
                        </strong>
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {podeGerenciarSala && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={removendoId === mat.id}
                        onClick={() => handleRemoverMaterial(mat.id)}
                        className="h-6 w-6 text-slate-400 hover:text-red-700 cursor-pointer"
                        title="Excluir material"
                      >
                        {removendoId === mat.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </Button>
                    )}
                  </div>
                </div>

                {mat.descricao && (
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {mat.descricao}
                  </p>
                )}

                <div className="flex items-center justify-between bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-md bg-red-50 text-red-800 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="truncate">
                      <p className="text-xs font-medium text-slate-800 truncate">
                        {nomeArquivo}
                      </p>
                    </div>
                  </div>

                  <a
                    href={mat.arquivo_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={nomeArquivo}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-input bg-white hover:bg-accent hover:text-accent-foreground text-xs font-medium shrink-0 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar
                  </a>
                </div>
              </article>
            )
          })
        )}
      </div>
    </div>
  )
}