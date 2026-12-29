export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      ativos: {
        Row: {
          codigo: string
          conta_id: string | null
          criado_em: string
          empresa_id: string | null
          id: string
          nome: string | null
          observacao: string | null
          tipo: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          conta_id?: string | null
          criado_em?: string
          empresa_id?: string | null
          id?: string
          nome?: string | null
          observacao?: string | null
          tipo: string
          usuario_id?: string
        }
        Update: {
          codigo?: string
          conta_id?: string | null
          criado_em?: string
          empresa_id?: string | null
          id?: string
          nome?: string | null
          observacao?: string | null
          tipo?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ativos_usuario_id_empresa_id_fkey"
            columns: ["usuario_id", "empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "ativos_usuario_id_conta_id_fkey"
            columns: ["usuario_id", "conta_id"]
            isOneToOne: false
            referencedRelation: "contas_financeiras"
            referencedColumns: ["usuario_id", "id"]
          },
        ]
      }
      avaliacoes_bens: {
        Row: {
          bem_id: string
          criado_em: string
          data: string
          id: string
          usuario_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          bem_id: string
          criado_em?: string
          data: string
          id?: string
          usuario_id?: string
          valor: number
        }
        Update: {
          bem_id?: string
          criado_em?: string
          data?: string
          id?: string
          usuario_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "avaliacoes_bens_usuario_id_bem_id_fkey"
            columns: ["usuario_id", "bem_id"]
            isOneToOne: false
            referencedRelation: "bens"
            referencedColumns: ["usuario_id", "id"]
          },
        ]
      }
      bens: {
        Row: {
          ativo: boolean
          criado_em: string
          data_saida: string | null
          empresa_id: string | null
          id: string
          nome: string
          observacao: string | null
          tipo: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          criado_em?: string
          data_saida?: string | null
          empresa_id?: string | null
          id?: string
          nome: string
          observacao?: string | null
          tipo: string
          usuario_id?: string
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          data_saida?: string | null
          empresa_id?: string | null
          id?: string
          nome?: string
          observacao?: string | null
          tipo?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bens_usuario_id_empresa_id_fkey"
            columns: ["usuario_id", "empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["usuario_id", "id"]
          },
        ]
      }
      categorias: {
        Row: {
          ativa: boolean
          criado_em: string
          grupo_id: string
          id: string
          nome: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          criado_em?: string
          grupo_id: string
          id?: string
          nome: string
          usuario_id?: string
        }
        Update: {
          ativa?: boolean
          criado_em?: string
          grupo_id?: string
          id?: string
          nome?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "categorias_usuario_id_grupo_id_fkey"
            columns: ["usuario_id", "grupo_id"]
            isOneToOne: false
            referencedRelation: "grupos"
            referencedColumns: ["usuario_id", "id"]
          },
        ]
      }
      centros_custo: {
        Row: {
          ativo: boolean
          criado_em: string
          id: string
          nome: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          criado_em?: string
          id?: string
          nome: string
          usuario_id?: string
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          id?: string
          nome?: string
          usuario_id?: string
        }
        Relationships: []
      }
      contas_financeiras: {
        Row: {
          agencia: string | null
          ativa: boolean
          codigo_banco: string | null
          criado_em: string
          data_saldo_inicial: string
          empresa_id: string | null
          exclusiva_investimento: boolean
          fora_do_saldo: boolean
          id: string
          instituicao: string | null
          meta: number | null
          nome: string
          numero_conta: string | null
          proposito: string | null
          saldo_inicial: number
          tipo: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          agencia?: string | null
          ativa?: boolean
          codigo_banco?: string | null
          criado_em?: string
          data_saldo_inicial?: string
          empresa_id?: string | null
          exclusiva_investimento?: boolean
          fora_do_saldo?: boolean
          id?: string
          instituicao?: string | null
          meta?: number | null
          nome: string
          numero_conta?: string | null
          proposito?: string | null
          saldo_inicial?: number
          tipo: string
          usuario_id?: string
        }
        Update: {
          agencia?: string | null
          ativa?: boolean
          codigo_banco?: string | null
          criado_em?: string
          data_saldo_inicial?: string
          empresa_id?: string | null
          exclusiva_investimento?: boolean
          fora_do_saldo?: boolean
          id?: string
          instituicao?: string | null
          meta?: number | null
          nome?: string
          numero_conta?: string | null
          proposito?: string | null
          saldo_inicial?: number
          tipo?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contas_financeiras_usuario_id_empresa_id_fkey"
            columns: ["usuario_id", "empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["usuario_id", "id"]
          },
        ]
      }
      contas_fixas: {
        Row: {
          atualizado_em: string
          categoria_id: string
          conta_id: string
          criado_em: string
          dia: number
          gerado_ate: string | null
          id: string
          inicio: string
          meses: number | null
          usuario_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          categoria_id: string
          conta_id: string
          criado_em?: string
          dia: number
          gerado_ate?: string | null
          id?: string
          inicio: string
          meses?: number | null
          usuario_id?: string
          valor: number
        }
        Update: {
          atualizado_em?: string
          categoria_id?: string
          conta_id?: string
          criado_em?: string
          dia?: number
          gerado_ate?: string | null
          id?: string
          inicio?: string
          meses?: number | null
          usuario_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "contas_fixas_usuario_id_categoria_id_fkey"
            columns: ["usuario_id", "categoria_id"]
            isOneToOne: true
            referencedRelation: "categorias"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "contas_fixas_usuario_id_conta_id_fkey"
            columns: ["usuario_id", "conta_id"]
            isOneToOne: false
            referencedRelation: "contas_financeiras"
            referencedColumns: ["usuario_id", "id"]
          },
        ]
      }
      cotacoes_ativos: {
        Row: {
          ativo_id: string
          criado_em: string
          data: string
          id: string
          origem: string
          preco: number
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          ativo_id: string
          criado_em?: string
          data: string
          id?: string
          origem?: string
          preco: number
          usuario_id?: string
        }
        Update: {
          ativo_id?: string
          criado_em?: string
          data?: string
          id?: string
          origem?: string
          preco?: number
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cotacoes_ativos_usuario_id_ativo_id_fkey"
            columns: ["usuario_id", "ativo_id"]
            isOneToOne: false
            referencedRelation: "ativos"
            referencedColumns: ["usuario_id", "id"]
          },
        ]
      }
      dividas: {
        Row: {
          ativo: boolean
          bem_id: string | null
          categoria_id: string | null
          conta_id: string | null
          criado_em: string
          data_contrato: string | null
          data_quitacao: string | null
          id: string
          nome: string
          observacao: string | null
          prestacao_inicial: number | null
          prestacoes_total: number | null
          primeiro_vencimento: string | null
          taxa_contrato: number | null
          taxa_contrato_periodo: string | null
          tipo: string
          tipo_credito: string | null
          usuario_id: string
          valor_divida: number | null
          valor_prestacao: number | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          bem_id?: string | null
          categoria_id?: string | null
          conta_id?: string | null
          criado_em?: string
          data_contrato?: string | null
          data_quitacao?: string | null
          id?: string
          nome: string
          observacao?: string | null
          prestacao_inicial?: number | null
          prestacoes_total?: number | null
          primeiro_vencimento?: string | null
          taxa_contrato?: number | null
          taxa_contrato_periodo?: string | null
          tipo: string
          tipo_credito?: string | null
          usuario_id?: string
          valor_divida?: number | null
          valor_prestacao?: number | null
        }
        Update: {
          ativo?: boolean
          bem_id?: string | null
          categoria_id?: string | null
          conta_id?: string | null
          criado_em?: string
          data_contrato?: string | null
          data_quitacao?: string | null
          id?: string
          nome?: string
          observacao?: string | null
          prestacao_inicial?: number | null
          prestacoes_total?: number | null
          primeiro_vencimento?: string | null
          taxa_contrato?: number | null
          taxa_contrato_periodo?: string | null
          tipo?: string
          tipo_credito?: string | null
          usuario_id?: string
          valor_divida?: number | null
          valor_prestacao?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "dividas_categoria_fkey"
            columns: ["usuario_id", "categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "dividas_conta_fkey"
            columns: ["usuario_id", "conta_id"]
            isOneToOne: false
            referencedRelation: "contas_financeiras"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "dividas_usuario_id_bem_id_fkey"
            columns: ["usuario_id", "bem_id"]
            isOneToOne: false
            referencedRelation: "bens"
            referencedColumns: ["usuario_id", "id"]
          },
        ]
      }
      empresas: {
        Row: {
          atividade: string | null
          capital_social: number | null
          cnpj: string | null
          criado_em: string
          data_saida: string | null
          id: string
          nome: string
          observacao: string | null
          participacao: number
          razao_social: string | null
          regime: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          atividade?: string | null
          capital_social?: number | null
          cnpj?: string | null
          criado_em?: string
          data_saida?: string | null
          id?: string
          nome: string
          observacao?: string | null
          participacao: number
          razao_social?: string | null
          regime: string
          usuario_id?: string
        }
        Update: {
          atividade?: string | null
          capital_social?: number | null
          cnpj?: string | null
          criado_em?: string
          data_saida?: string | null
          id?: string
          nome?: string
          observacao?: string | null
          participacao?: number
          razao_social?: string | null
          regime?: string
          usuario_id?: string
        }
        Relationships: []
      }
      formas_pagamento: {
        Row: {
          ativa: boolean
          criado_em: string
          dias_recebimento: number
          id: string
          nome: string
          parcelas_max: number
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          criado_em?: string
          dias_recebimento?: number
          id?: string
          nome: string
          parcelas_max?: number
          usuario_id?: string
        }
        Update: {
          ativa?: boolean
          criado_em?: string
          dias_recebimento?: number
          id?: string
          nome?: string
          parcelas_max?: number
          usuario_id?: string
        }
        Relationships: []
      }
      gastos_imoveis: {
        Row: {
          credor: string | null
          criado_em: string
          data: string
          descricao: string | null
          etapa: string
          id: string
          imovel_id: string
          lancamento_id: string | null
          usuario_id: string
          valor: number
          venda_id: string | null
        }
        ComputedFields: never
        Insert: {
          credor?: string | null
          criado_em?: string
          data: string
          descricao?: string | null
          etapa: string
          id?: string
          imovel_id: string
          lancamento_id?: string | null
          usuario_id?: string
          valor: number
          venda_id?: string | null
        }
        Update: {
          credor?: string | null
          criado_em?: string
          data?: string
          descricao?: string | null
          etapa?: string
          id?: string
          imovel_id?: string
          lancamento_id?: string | null
          usuario_id?: string
          valor?: number
          venda_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gastos_imoveis_imovel_fkey"
            columns: ["usuario_id", "imovel_id"]
            isOneToOne: false
            referencedRelation: "imoveis_venda"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "gastos_imoveis_lancamento_fkey"
            columns: ["usuario_id", "lancamento_id"]
            isOneToOne: false
            referencedRelation: "lancamentos"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "gastos_imoveis_venda_fkey"
            columns: ["usuario_id", "imovel_id", "venda_id"]
            isOneToOne: false
            referencedRelation: "vendas_imoveis"
            referencedColumns: ["usuario_id", "imovel_id", "id"]
          },
        ]
      }
      grupos: {
        Row: {
          ativo: boolean
          criado_em: string
          id: string
          natureza: string
          nome: string
          ordem: number
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          criado_em?: string
          id?: string
          natureza: string
          nome: string
          ordem?: number
          usuario_id?: string
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          id?: string
          natureza?: string
          nome?: string
          ordem?: number
          usuario_id?: string
        }
        Relationships: []
      }
      imoveis_venda: {
        Row: {
          criado_em: string
          bem_id: string | null
          data_bem: string | null
          data_saldo_inicial: string
          empresa_id: string | null
          id: string
          nome: string
          observacao: string | null
          plano: string
          saldo_inicial: number
          total_previsto: number | null
          unidades: number
          usuario_id: string
          valor_previsto: number | null
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          bem_id?: string | null
          data_bem?: string | null
          data_saldo_inicial?: string
          empresa_id?: string | null
          id?: string
          nome: string
          observacao?: string | null
          plano?: string
          saldo_inicial?: number
          total_previsto?: number | null
          unidades?: number
          usuario_id?: string
          valor_previsto?: number | null
        }
        Update: {
          criado_em?: string
          bem_id?: string | null
          data_bem?: string | null
          data_saldo_inicial?: string
          empresa_id?: string | null
          id?: string
          nome?: string
          observacao?: string | null
          plano?: string
          saldo_inicial?: number
          total_previsto?: number | null
          unidades?: number
          usuario_id?: string
          valor_previsto?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "imoveis_venda_bem_fkey"
            columns: ["usuario_id", "bem_id"]
            isOneToOne: false
            referencedRelation: "bens"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "imoveis_venda_empresa_fkey"
            columns: ["usuario_id", "empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["usuario_id", "id"]
          },
        ]
      }
      vendas_imoveis: {
        Row: {
          criado_em: string
          data: string
          descricao: string | null
          id: string
          imovel_id: string
          lancamento_id: string | null
          unidades: number
          usuario_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          data: string
          descricao?: string | null
          id?: string
          imovel_id: string
          lancamento_id?: string | null
          unidades?: number
          usuario_id?: string
          valor: number
        }
        Update: {
          criado_em?: string
          data?: string
          descricao?: string | null
          id?: string
          imovel_id?: string
          lancamento_id?: string | null
          unidades?: number
          usuario_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "vendas_imoveis_imovel_fkey"
            columns: ["usuario_id", "imovel_id"]
            isOneToOne: false
            referencedRelation: "imoveis_venda"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "vendas_imoveis_lancamento_fkey"
            columns: ["usuario_id", "lancamento_id"]
            isOneToOne: false
            referencedRelation: "lancamentos"
            referencedColumns: ["usuario_id", "id"]
          },
        ]
      }
      importacoes: {
        Row: {
          arquivo: string
          assinatura: string
          ativos_criados: string[]
          criado_em: string
          desfeita_em: string | null
          id: string
          origem: string
          pessoas_criadas: string[]
          quantidade: number
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          arquivo: string
          assinatura: string
          ativos_criados?: string[]
          criado_em?: string
          desfeita_em?: string | null
          id?: string
          origem?: string
          pessoas_criadas?: string[]
          quantidade: number
          usuario_id?: string
        }
        Update: {
          arquivo?: string
          assinatura?: string
          ativos_criados?: string[]
          criado_em?: string
          desfeita_em?: string | null
          id?: string
          origem?: string
          pessoas_criadas?: string[]
          quantidade?: number
          usuario_id?: string
        }
        Relationships: []
      }
      lancamentos: {
        Row: {
          atualizado_em: string
          categoria_id: string | null
          centro_custo_id: string | null
          conta_destino_id: string | null
          conta_fixa_id: string | null
          conta_id: string | null
          criado_em: string
          data_lancamento: string
          data_pagamento: string | null
          data_vencimento: string
          desconto: number
          divida_id: string | null
          dono_empresa_id: string | null
          forma_pagamento_id: string | null
          grupo_parcelas_id: string | null
          id: string
          imovel_id: string | null
          investimento_imovel: boolean
          importacao_id: string | null
          juros: number
          juros_embutidos: number
          misturado: boolean
          multa: number
          observacao: string | null
          parcela_num: number | null
          parcela_total: number | null
          pessoa_id: string | null
          tipo: string
          tipo_retirada: string | null
          usuario_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          categoria_id?: string | null
          centro_custo_id?: string | null
          conta_destino_id?: string | null
          conta_fixa_id?: string | null
          conta_id?: string | null
          criado_em?: string
          data_lancamento?: string
          data_pagamento?: string | null
          data_vencimento: string
          desconto?: number
          divida_id?: string | null
          dono_empresa_id?: string | null
          forma_pagamento_id?: string | null
          grupo_parcelas_id?: string | null
          id?: string
          imovel_id?: string | null
          investimento_imovel?: boolean
          importacao_id?: string | null
          juros?: number
          juros_embutidos?: number
          misturado?: boolean
          multa?: number
          observacao?: string | null
          parcela_num?: number | null
          parcela_total?: number | null
          pessoa_id?: string | null
          tipo: string
          tipo_retirada?: string | null
          usuario_id?: string
          valor: number
        }
        Update: {
          atualizado_em?: string
          categoria_id?: string | null
          centro_custo_id?: string | null
          conta_destino_id?: string | null
          conta_fixa_id?: string | null
          conta_id?: string | null
          criado_em?: string
          data_lancamento?: string
          data_pagamento?: string | null
          data_vencimento?: string
          desconto?: number
          divida_id?: string | null
          dono_empresa_id?: string | null
          forma_pagamento_id?: string | null
          grupo_parcelas_id?: string | null
          id?: string
          imovel_id?: string | null
          investimento_imovel?: boolean
          importacao_id?: string | null
          juros?: number
          juros_embutidos?: number
          misturado?: boolean
          multa?: number
          observacao?: string | null
          parcela_num?: number | null
          parcela_total?: number | null
          pessoa_id?: string | null
          tipo?: string
          tipo_retirada?: string | null
          usuario_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "lancamentos_imovel_fkey"
            columns: ["usuario_id", "imovel_id"]
            isOneToOne: false
            referencedRelation: "imoveis_venda"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "lancamentos_conta_fixa_fkey"
            columns: ["usuario_id", "conta_fixa_id"]
            isOneToOne: false
            referencedRelation: "contas_fixas"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "lancamentos_divida_fkey"
            columns: ["usuario_id", "divida_id"]
            isOneToOne: false
            referencedRelation: "dividas"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "lancamentos_usuario_id_categoria_id_fkey"
            columns: ["usuario_id", "categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "lancamentos_usuario_id_centro_custo_id_fkey"
            columns: ["usuario_id", "centro_custo_id"]
            isOneToOne: false
            referencedRelation: "centros_custo"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "lancamentos_usuario_id_conta_destino_id_fkey"
            columns: ["usuario_id", "conta_destino_id"]
            isOneToOne: false
            referencedRelation: "contas_financeiras"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "lancamentos_usuario_id_conta_id_fkey"
            columns: ["usuario_id", "conta_id"]
            isOneToOne: false
            referencedRelation: "contas_financeiras"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "lancamentos_usuario_id_dono_empresa_id_fkey"
            columns: ["usuario_id", "dono_empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "lancamentos_usuario_id_forma_pagamento_id_fkey"
            columns: ["usuario_id", "forma_pagamento_id"]
            isOneToOne: false
            referencedRelation: "formas_pagamento"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "lancamentos_usuario_id_importacao_id_fkey"
            columns: ["usuario_id", "importacao_id"]
            isOneToOne: false
            referencedRelation: "importacoes"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "lancamentos_usuario_id_pessoa_id_fkey"
            columns: ["usuario_id", "pessoa_id"]
            isOneToOne: false
            referencedRelation: "pessoas"
            referencedColumns: ["usuario_id", "id"]
          },
        ]
      }
      limites_gastos: {
        Row: {
          atualizado_em: string
          categoria_id: string
          criado_em: string
          id: string
          tipo: string
          usuario_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          categoria_id: string
          criado_em?: string
          id?: string
          tipo: string
          usuario_id?: string
          valor: number
        }
        Update: {
          atualizado_em?: string
          categoria_id?: string
          criado_em?: string
          id?: string
          tipo?: string
          usuario_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "limites_gastos_usuario_id_categoria_id_fkey"
            columns: ["usuario_id", "categoria_id"]
            isOneToOne: true
            referencedRelation: "categorias"
            referencedColumns: ["usuario_id", "id"]
          },
        ]
      }
      movimentos_renda_fixa: {
        Row: {
          cotacao: number | null
          cotacao_compra: number | null
          criado_em: string
          data: string
          id: string
          investido: number | null
          lancamento_id: string | null
          observacao: string | null
          resgate_total: boolean
          tipo: string
          titulo_id: string
          usuario_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          cotacao?: number | null
          cotacao_compra?: number | null
          criado_em?: string
          data: string
          id?: string
          investido?: number | null
          lancamento_id?: string | null
          observacao?: string | null
          resgate_total?: boolean
          tipo: string
          titulo_id: string
          usuario_id?: string
          valor: number
        }
        Update: {
          cotacao?: number | null
          cotacao_compra?: number | null
          criado_em?: string
          data?: string
          id?: string
          investido?: number | null
          lancamento_id?: string | null
          observacao?: string | null
          resgate_total?: boolean
          tipo?: string
          titulo_id?: string
          usuario_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "movimentos_renda_fixa_usuario_id_lancamento_id_fkey"
            columns: ["usuario_id", "lancamento_id"]
            isOneToOne: false
            referencedRelation: "lancamentos"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "movimentos_renda_fixa_usuario_id_titulo_id_fkey"
            columns: ["usuario_id", "titulo_id"]
            isOneToOne: false
            referencedRelation: "titulos_renda_fixa"
            referencedColumns: ["usuario_id", "id"]
          },
        ]
      }
      operacoes_ativos: {
        Row: {
          ativo_id: string
          criado_em: string
          custos: number
          data: string
          id: string
          importacao_id: string | null
          lancamento_id: string | null
          observacao: string | null
          preco: number | null
          quantidade: number | null
          tipo: string
          tipo_provento: string | null
          usuario_id: string
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          ativo_id: string
          criado_em?: string
          custos?: number
          data: string
          id?: string
          importacao_id?: string | null
          lancamento_id?: string | null
          observacao?: string | null
          preco?: number | null
          quantidade?: number | null
          tipo: string
          tipo_provento?: string | null
          usuario_id?: string
          valor?: number | null
        }
        Update: {
          ativo_id?: string
          criado_em?: string
          custos?: number
          data?: string
          id?: string
          importacao_id?: string | null
          lancamento_id?: string | null
          observacao?: string | null
          preco?: number | null
          quantidade?: number | null
          tipo?: string
          tipo_provento?: string | null
          usuario_id?: string
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "operacoes_ativos_usuario_id_ativo_id_fkey"
            columns: ["usuario_id", "ativo_id"]
            isOneToOne: false
            referencedRelation: "ativos"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "operacoes_ativos_usuario_id_importacao_id_fkey"
            columns: ["usuario_id", "importacao_id"]
            isOneToOne: false
            referencedRelation: "importacoes"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "operacoes_ativos_usuario_id_lancamento_id_fkey"
            columns: ["usuario_id", "lancamento_id"]
            isOneToOne: false
            referencedRelation: "lancamentos"
            referencedColumns: ["usuario_id", "id"]
          },
        ]
      }
      perfis: {
        Row: {
          boas_vindas_em: string | null
          criado_em: string
          exclusao_pedida_em: string | null
          id: string
          nome: string
          ofertas_aceitas_em: string | null
          ofertas_retiradas_em: string | null
          plano: string
          termos_aceitos_em: string | null
          termos_versao: string | null
        }
        ComputedFields: never
        Insert: {
          boas_vindas_em?: string | null
          criado_em?: string
          exclusao_pedida_em?: string | null
          id: string
          nome?: string
          ofertas_aceitas_em?: string | null
          ofertas_retiradas_em?: string | null
          plano?: string
          termos_aceitos_em?: string | null
          termos_versao?: string | null
        }
        Update: {
          boas_vindas_em?: string | null
          criado_em?: string
          exclusao_pedida_em?: string | null
          id?: string
          nome?: string
          ofertas_aceitas_em?: string | null
          ofertas_retiradas_em?: string | null
          plano?: string
          termos_aceitos_em?: string | null
          termos_versao?: string | null
        }
        Relationships: []
      }
      pessoas: {
        Row: {
          ativa: boolean
          bairro: string | null
          cep: string | null
          cidade: string | null
          complemento: string | null
          contato: string | null
          criado_em: string
          descricao: string | null
          documento: string | null
          id: string
          logradouro: string | null
          nome: string
          numero: string | null
          tipo: string
          uf: string | null
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          complemento?: string | null
          contato?: string | null
          criado_em?: string
          descricao?: string | null
          documento?: string | null
          id?: string
          logradouro?: string | null
          nome: string
          numero?: string | null
          tipo?: string
          uf?: string | null
          usuario_id?: string
        }
        Update: {
          ativa?: boolean
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          complemento?: string | null
          contato?: string | null
          criado_em?: string
          descricao?: string | null
          documento?: string | null
          id?: string
          logradouro?: string | null
          nome?: string
          numero?: string | null
          tipo?: string
          uf?: string | null
          usuario_id?: string
        }
        Relationships: []
      }
      planos_futuro: {
        Row: {
          aporte_mensal: number
          cenario: string
          criado_em: string
          idade_atual: number
          idade_fim: number | null
          idade_parar: number
          ja_tem: number
          ja_tem_app: number
          outra_renda: number
          renda_desejada: number
          salvo_em: string
          taxa_real: number
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          aporte_mensal: number
          cenario: string
          criado_em?: string
          idade_atual: number
          idade_fim?: number | null
          idade_parar: number
          ja_tem: number
          ja_tem_app: number
          outra_renda?: number
          renda_desejada: number
          salvo_em: string
          taxa_real: number
          usuario_id?: string
        }
        Update: {
          aporte_mensal?: number
          cenario?: string
          criado_em?: string
          idade_atual?: number
          idade_fim?: number | null
          idade_parar?: number
          ja_tem?: number
          ja_tem_app?: number
          outra_renda?: number
          renda_desejada?: number
          salvo_em?: string
          taxa_real?: number
          usuario_id?: string
        }
        Relationships: []
      }
      saldos_dividas: {
        Row: {
          criado_em: string
          data: string
          divida_id: string
          id: string
          saldo: number
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          data: string
          divida_id: string
          id?: string
          saldo: number
          usuario_id?: string
        }
        Update: {
          criado_em?: string
          data?: string
          divida_id?: string
          id?: string
          saldo?: number
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saldos_dividas_usuario_id_divida_id_fkey"
            columns: ["usuario_id", "divida_id"]
            isOneToOne: false
            referencedRelation: "dividas"
            referencedColumns: ["usuario_id", "id"]
          },
        ]
      }
      titulos_renda_fixa: {
        Row: {
          conta_id: string | null
          criado_em: string
          empresa_id: string | null
          id: string
          indexador: string
          instituicao: string | null
          moeda: string
          nome: string
          observacao: string | null
          plano: string | null
          tabela_ir: string | null
          taxa: number
          tipo: string
          usuario_id: string
          vencimento: string | null
        }
        ComputedFields: never
        Insert: {
          conta_id?: string | null
          criado_em?: string
          empresa_id?: string | null
          id?: string
          indexador: string
          instituicao?: string | null
          moeda?: string
          nome: string
          observacao?: string | null
          plano?: string | null
          tabela_ir?: string | null
          taxa: number
          tipo: string
          usuario_id?: string
          vencimento?: string | null
        }
        Update: {
          conta_id?: string | null
          criado_em?: string
          empresa_id?: string | null
          id?: string
          indexador?: string
          instituicao?: string | null
          moeda?: string
          nome?: string
          observacao?: string | null
          plano?: string | null
          tabela_ir?: string | null
          taxa?: number
          tipo?: string
          usuario_id?: string
          vencimento?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "titulos_renda_fixa_usuario_id_empresa_id_fkey"
            columns: ["usuario_id", "empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["usuario_id", "id"]
          },
          {
            foreignKeyName: "titulos_renda_fixa_usuario_id_conta_id_fkey"
            columns: ["usuario_id", "conta_id"]
            isOneToOne: false
            referencedRelation: "contas_financeiras"
            referencedColumns: ["usuario_id", "id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      aceitar_termos: { Args: { p_versao: string }; Returns: string }
      aplicar_conta_fixa: { Args: { p_id: string }; Returns: number }
      aplicar_prestacoes_divida: { Args: { p_id: string }; Returns: number }
      cancelar_exclusao_conta: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      definir_ofertas: { Args: { p_aceita: boolean }; Returns: boolean }
      desfazer_importacao: { Args: { p_id: string }; Returns: number }
      encargos_por_mes: {
        Args: { p_ano: number; p_empresa?: string }
        Returns: {
          descontos_concedidos: number
          descontos_obtidos: number
          juros_pagos: number
          juros_recebidos: number
          mes: number
          multas_pagas: number
          multas_recebidas: number
        }[]
      }
      encerrar_conta_fixa: { Args: { p_id: string }; Returns: number }
      extrato_conta: {
        Args: { p_conta: string; p_fim: string; p_inicio: string }
        Returns: {
          categoria: string
          data: string
          lancamento_id: string
          observacao: string
          ordem: number
          outra_conta: string
          pessoa: string
          saldo: number
          tipo: string
          valor: number
        }[]
      }
      fim_conta_fixa: {
        Args: { p_inicio: string; p_meses: number }
        Returns: string
      }
      fluxo_diario: {
        Args: {
          p_conta?: string
          p_empresa?: string
          p_fim: string
          p_hoje: string
          p_inicio: string
        }
        Returns: {
          dia: string
          entradas: number
          entradas_previstas: number
          previsto: boolean
          saidas: number
          saidas_previstas: number
          saldo: number
        }[]
      }
      gerar_meses_conta_fixa: { Args: { p_id: string }; Returns: number }
      gerar_prestacoes_divida: { Args: { p_id: string }; Returns: number }
      importar_lancamentos: {
        Args: {
          p_arquivo: string
          p_assinatura: string
          p_linhas: Json
          p_pessoas: Json
        }
        Returns: string
      }
      importar_proventos: {
        Args: {
          p_arquivo: string
          p_assinatura: string
          p_ativos: Json
          p_categoria: string
          p_conta: string
          p_linhas: Json
        }
        Returns: number
      }
      juros_da_prestacao: {
        Args: {
          p_divida: number
          p_num: number
          p_total: number
          p_valor: number
        }
        Returns: number
      }
      juros_das_dividas: {
        Args: { p_hoje: string }
        Returns: {
          a_pagar: number
          pagos_ano: number
          pagos_mes: number
          prestacoes_abertas: number
        }[]
      }
      movimentos_contas: {
        Args: Record<PropertyKey, never>
        Returns: {
          categoria_id: string
          conta_id: string
          data_pagamento: string
          data_vencimento: string
          delta: number
          lancamento_id: string
          observacao: string
          outra_conta_id: string
          pessoa_id: string
          tipo: string
        }[]
      }
      patrimonio_mensal: {
        Args: { p_hoje: string; p_meses: number }
        Returns: {
          bens: number
          contas: number
          data: string
          dividas: number
          empresas: number
          investimentos: number
          liquido: number
          mes: string
        }[]
      }
      pedir_exclusao_conta: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      quitar_prestacoes_divida: {
        Args: { p_data: string; p_id: string }
        Returns: number
      }
      registrar_acesso: { Args: { p_ip: string }; Returns: undefined }
      registrar_tentativa: {
        Args: { p_acao: string; p_chaves: string[] }
        Returns: boolean
      }
      resultado_mensal: {
        Args: { p_ano: number; p_empresa?: string; p_visao?: string }
        Returns: {
          categoria: string
          categoria_ativa: boolean
          categoria_id: string
          grupo: string
          grupo_ativo: boolean
          grupo_id: string
          grupo_ordem: number
          mes: number
          natureza: string
          valor: number
        }[]
      }
      resultado_por_centro: {
        Args: { p_ano: number; p_empresa?: string; p_visao?: string }
        Returns: {
          centro_id: string
          mes: number
          natureza: string
          valor: number
        }[]
      }
      saldo_divida_na_data: {
        Args: { p_data: string; p_divida: string }
        Returns: number
      }
      saldos_contas: {
        Args: { p_data_atual: string; p_data_prevista: string }
        Returns: {
          ativa: boolean
          conta_id: string
          instituicao: string
          nome: string
          saldo_atual: number
          saldo_inicial: number
          saldo_previsto: number
          tipo: string
        }[]
      }
      saldos_das_dividas: {
        Args: { p_hoje: string }
        Returns: {
          data: string
          divida_id: string
          saldo: number
        }[]
      }
      valor_investimentos_na_data: { Args: { p_data: string }; Returns: number }
      vencimento_conta_fixa: {
        Args: { p_dia: number; p_mes: string }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
