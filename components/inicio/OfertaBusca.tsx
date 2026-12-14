'use client';

import { useEffect, useState } from 'react';
import { ChamadaPro } from '@/components/ChamadaPro';
import { rastrear } from '@/lib/cliente/rastrear';
import { CHAVE_OFERTA_BUSCA, lerSessaoOferta, marcarOfertaVista, ofertaPodeAparecer, type OfertaDaBusca, type SessaoOferta } from '@/lib/ofertaBusca';
import { BOTAO_ESCURO_PEQUENO } from '@/components/ui/estilos';
import { IconeFechar, IconeSino } from './Icones';

function lerSessao(): SessaoOferta {
  try {
    return lerSessaoOferta(window.sessionStorage.getItem(CHAVE_OFERTA_BUSCA));
  } catch {
    return lerSessaoOferta(null);
  }
}

function gravarSessao(s: SessaoOferta) {
  try {
    window.sessionStorage.setItem(CHAVE_OFERTA_BUSCA, JSON.stringify(s));
  } catch {
    // sem armazenamento: a oferta só pode voltar na próxima busca
  }
}

type Props = { oferta: OfertaDaBusca; segmento: string | null; total: number };

/** O convite em si, sem a regra da sessão: uma linha discreta entre a contagem e os editais. */
export function CartaoOfertaBusca({ oferta, segmento, total, aoFechar }: Props & { aoFechar: () => void }) {
  return (
    <aside aria-label="Receber novos editais" className="relative flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border border-line bg-raised py-3 pl-4 pr-12 motion-safe:animate-entrar">
      <span aria-hidden="true" className="hidden size-9 shrink-0 items-center justify-center rounded-sm bg-rio-soft text-rio sm:flex">
        <IconeSino className="size-[18px]" />
      </span>
      <div className="min-w-0 flex-1 basis-64">
        <p className="text-pretty text-[15px] font-semibold leading-snug">{oferta.titulo}</p>
        <p className="mt-0.5 text-pretty text-[13px] leading-snug text-ink-muted">{oferta.texto}</p>
      </div>
      <ChamadaPro href={oferta.href} origem="oferta_busca" segmento={segmento} resultados={total} className={BOTAO_ESCURO_PEQUENO}>
        Criar alerta
        <span className="font-normal opacity-80">Pro, {oferta.preco}</span>
      </ChamadaPro>
      <button type="button" onClick={aoFechar} aria-label="Fechar a oferta" className="absolute right-0.5 top-0.5 flex size-11 items-center justify-center rounded-sm text-ink-muted hover:bg-sunken hover:text-ink">
        <IconeFechar className="size-4" />
      </button>
    </aside>
  );
}

/**
 * Oferta do Pro depois da busca: no fluxo da página, nunca um pop-up, logo acima dos editais. A página monta uma
 * por busca (key); fechar no X vale para a sessão inteira.
 */
export function OfertaBusca(p: Props) {
  const [visivel, setVisivel] = useState(false);
  const { chave } = p.oferta;
  const { segmento, total } = p;
  useEffect(() => {
    const sessao = lerSessao();
    if (!ofertaPodeAparecer(sessao)) return;
    setVisivel(true);
    if (sessao.vistas.includes(chave)) return;
    gravarSessao(marcarOfertaVista(sessao, chave));
    rastrear('pro_offer_viewed', { origem: 'oferta_busca', segmento, resultados: total });
  }, [chave, segmento, total]);
  if (!visivel) return null;

  function fechar() {
    setVisivel(false);
    gravarSessao({ ...lerSessao(), fechada: true });
  }
  return <CartaoOfertaBusca {...p} aoFechar={fechar} />;
}
