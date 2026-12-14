'use client';

import { useState } from 'react';
import { MAX_EXPORTACAO } from '@/lib/csv';
import { ERRO_EXPORTAR, ErroDaApi, mensagemDaApi, nomeDoArquivo } from '@/lib/exportar-cliente';
import { numero } from '@/lib/formato';
import { AVISO_EXPORTAR_GRATIS } from '@/lib/limiteBusca';
import { BOTAO_NEUTRO_PEQUENO } from '@/components/ui/estilos';
import { IconeBaixar } from './Icones';

type Props = {
  /** Parâmetros da busca atual (os mesmos de /api/busca). */
  parametros: string;
  total: number;
  /** Recebe a mensagem de erro (ou null ao começar de novo); quem chama a mostra, para não aumentar a linha da contagem. */
  aoErro: (mensagem: string | null) => void;
  /** Grátis pesquisando um assunto: a planilha só traz os editais liberados, e a tela avisa. */
  limitado?: boolean;
};

/** Baixa a planilha (CSV) da busca atual. Por fetch, para mostrar o erro da API (como o limite por hora) em vez de um download quebrado. */
export function BotaoExportar({ parametros, total, aoErro, limitado = false }: Props) {
  const [baixando, setBaixando] = useState(false);

  async function exportar() {
    setBaixando(true);
    aoErro(null);
    try {
      const r = await fetch(`/api/exportar?${parametros}`);
      if (!r.ok) {
        const corpo: unknown = await r.json().catch(() => null);
        throw new ErroDaApi(mensagemDaApi(corpo));
      }
      const nome = nomeDoArquivo(r.headers.get('content-disposition'), new Date());
      const url = URL.createObjectURL(await r.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = nome;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      if (limitado) aoErro(AVISO_EXPORTAR_GRATIS);
    } catch (e) {
      aoErro(e instanceof ErroDaApi ? e.message : ERRO_EXPORTAR);
    } finally {
      setBaixando(false);
    }
  }

  return (
    <button
      type="button"
      onClick={exportar}
      disabled={total === 0 || baixando}
      aria-busy={baixando}
      aria-label={baixando ? 'Exportando planilha…' : 'Exportar planilha (CSV)'}
      title={`Baixa uma planilha (CSV) com até ${numero(MAX_EXPORTACAO)} editais desta busca`}
      className={`${BOTAO_NEUTRO_PEQUENO} max-lg:size-11 max-lg:px-0 ${baixando ? 'motion-safe:animate-pulse' : ''}`}
    >
      <IconeBaixar className="size-4" />
      <span className="max-lg:hidden">{baixando ? 'Exportando…' : 'Exportar'}</span>
    </button>
  );
}
