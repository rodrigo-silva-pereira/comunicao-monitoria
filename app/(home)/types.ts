export type TiposUsuario = "DISCENTE" | "MONITOR" | "DOCENTE"

export interface Mensagem {
  id: string
  autor: string
  papel: TiposUsuario
  horario: string
  texto: string
}

export interface MaterialDidatico {
  id: string
  titulo: string
  descricao?: string | null
  arquivo_url: string
  publicado_em: string
  autor_id?: string | null
  autor?: {
    nome: string
    tipo_perfil?: "DOCENTE" | "DISCENTE"
  } | null
}

export interface MonitorResumo {
  id: string
  nome: string
  matricula?: string | null
}

export interface Disciplina {
  id?: string
  codigo: string
  nome: string
  docente: string
  monitoresLista?: MonitorResumo[]
  canais?: {
    PUBLICO: string | null
    PRIVADO: string | null
  }
  materiais?: MaterialDidatico[]
  sessoes: {
    id?: string
    dia: string
    horario: string
    local: string
  }[]
}