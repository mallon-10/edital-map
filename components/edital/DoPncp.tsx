'use client';

import { useEffect, useState } from 'react';
import { arquivosDoPncp } from '@/lib/pncp/arquivos';
import { compraDoPncp, type DetalhesCompra } from '@/lib/pncp/compra';
import { itensDoPncp } from '@/lib/pncp/itens';
import type { ArquivoEdital } from '@/lib/tipos';
import type { ChaveCompra } from '@/worker/mapear';

/** Pedidos em andamento ou prontos, por chave: duas partes da página que pedem o mesmo (documentos nas abas) fazem uma chamada só. */
const pedidos = new Map<string, Promise<unknown>>();

/**
 * Lê do PNCP no navegador depois que a página abre. `undefined` = carregando; `null` = o PNCP não respondeu.
 * O servidor não chama o PNCP: da Vercel ele ficava sem resposta e segurava cada página 8 s.
 */
export function usePncp<T>(chave: string, carregar: () => Promise<T>): T | null | undefined {
  const [estado, setEstado] = useState<{ chave: string; valor: T | null } | null>(null);
  useEffect(() => {
    let ativo = true;
    let pedido = pedidos.get(chave) as Promise<T> | undefined;
    if (!pedido) {
      pedido = carregar();
      pedidos.set(chave, pedido);
      // Falhou: a próxima vez que alguém pedir, tenta de novo.
      pedido.catch(() => pedidos.delete(chave));
    }
    pedido.then(
      (valor) => ativo && setEstado({ chave, valor }),
      () => ativo && setEstado({ chave, valor: null }),
    );
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a chave resume o que `carregar` pede
  }, [chave]);
  return estado?.chave === chave ? estado.valor : undefined;
}

export const useArquivos = (compra: ChaveCompra): ArquivoEdital[] | null | undefined => usePncp(`arquivos:${compra.id}`, () => arquivosDoPncp(compra));
export const useCompra = (compra: ChaveCompra): DetalhesCompra | null | undefined => usePncp(`compra:${compra.id}`, () => compraDoPncp(compra));
export const useItens = (compra: ChaveCompra, limite: number) => usePncp(`itens:${compra.id}:${limite}`, () => itensDoPncp(compra, limite));
