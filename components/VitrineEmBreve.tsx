'use client';

import { useState } from 'react';
import { registrar } from '@/lib/cliente/registrar';
import type { Recurso } from '@/lib/eventos';

const ITENS: ReadonlyArray<{ id: Recurso; titulo: string; texto: string }> = [
  { id: 'preco_referencia', titulo: 'Preço de referência', texto: 'Quanto foi pago por itens parecidos em outras compras da região.' },
  { id: 'quem_venceu', titulo: 'Quem venceu compras parecidas', texto: 'Fornecedores que ganharam licitações do mesmo tipo.' },
];

export function VitrineEmBreve({ slug }: { slug: string }) {
  const [pedidos, setPedidos] = useState<Recurso[]>([]);
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-line bg-raised p-5">
      <h2 className="text-[13px] font-semibold text-ink-muted">Em breve no Edital Map</h2>
      {ITENS.map((item) => {
        const pedido = pedidos.includes(item.id);
        return (
          <div key={item.id} className="flex flex-col gap-2 border-t border-line pt-3 first-of-type:border-t-0 first-of-type:pt-0">
            <p className="text-[15px] font-semibold">{item.titulo}</p>
            <p className="text-sm leading-snug text-ink-muted">{item.texto}</p>
            <button
              type="button"
              disabled={pedido}
              onClick={() => {
                registrar('quer_recurso', { recurso: item.id, edital: slug });
                setPedidos((p) => [...p, item.id]);
              }}
              className="inline-flex h-11 items-center self-start rounded-sm border border-line-strong/60 bg-raised px-3 text-sm font-semibold hover:bg-sunken disabled:border-transparent disabled:bg-mata-soft disabled:text-mata lg:h-9"
            >
              {pedido ? 'Anotado. Obrigado pelo interesse!' : 'Quero ser avisado'}
            </button>
          </div>
        );
      })}
    </section>
  );
}
