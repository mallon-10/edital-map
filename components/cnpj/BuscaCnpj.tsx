'use client';

import { useId, useState, type FormEvent } from 'react';
import { consultarCnpj, type RespostaCnpj } from '@/lib/cliente/cnpj';
import { BOTAO_PRINCIPAL, CAMPO, CARTAO } from '@/components/ui/estilos';
import { PainelCnpj } from './PainelCnpj';

/** Campo do CNPJ da página /cnpj: mostra o diagnóstico da empresa e leva à busca pronta. */
export function BuscaCnpj() {
  const campo = useId();
  const [cnpj, setCnpj] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [r, setR] = useState<RespostaCnpj | null>(null);

  async function consultar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(null);
    setR(null);
    try {
      setR(await consultarCnpj(cnpj));
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não deu para consultar agora.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={consultar} className={`${CARTAO} flex flex-col gap-2 p-4 lg:p-5`}>
        <label htmlFor={campo} className="text-[15px] font-semibold">CNPJ da sua empresa</label>
        <div className="flex flex-wrap gap-2">
          <input
            id={campo}
            inputMode="numeric"
            placeholder="00.000.000/0000-00"
            value={cnpj}
            onChange={(e) => setCnpj(e.target.value)}
            required
            className={`${CAMPO} min-w-[12.5rem] flex-1 tabular-nums`}
          />
          {/* Celular estreito: o campo fica com o CNPJ inteiro à vista e o botão desce para a linha de baixo, na largura toda. */}
          <button type="submit" disabled={enviando} className={`${BOTAO_PRINCIPAL} grow sm:grow-0`}>
            {enviando ? 'Consultando…' : 'Ver oportunidades'}
          </button>
        </div>
        <p className="text-[12px] text-ink-muted">Usamos só a atividade pública da empresa na Receita. Nada é guardado.</p>
      </form>
      {erro ? (
        <p role="alert" className="text-sm text-pin-strong">
          {erro}
        </p>
      ) : null}
      {r ? <PainelCnpj key={r.empresa.razao} r={r} /> : null}
    </div>
  );
}
