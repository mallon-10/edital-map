import { lerFiltros } from '@/lib/filtros';
import { SEM_CACHE } from '@/lib/http';
import { diagnosticoDaBusca } from '@/lib/servidor/consultas';

/** Números das oportunidades para as categorias da empresa (painel do CNPJ). Só `q` e `uf` valem; nada é gravado e nenhum edital sai daqui. */
export async function GET(request: Request) {
  const recebidos = new URL(request.url).searchParams;
  const filtros = lerFiltros(new URLSearchParams({ q: recebidos.get('q') ?? '', uf: recebidos.get('uf') ?? '' }));
  if (!filtros.q) return Response.json({ erro: 'Escolha ao menos uma categoria.' }, { status: 400, headers: SEM_CACHE });
  try {
    return Response.json(await diagnosticoDaBusca(filtros), { headers: SEM_CACHE });
  } catch (erro) {
    console.error(erro);
    return Response.json({ erro: 'Não foi possível calcular agora.' }, { status: 502, headers: SEM_CACHE });
  }
}
