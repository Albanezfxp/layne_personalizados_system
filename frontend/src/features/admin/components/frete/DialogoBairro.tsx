import { useState, type FormEvent } from "react";
import { Button } from "../../../../components/ui/Button";
import { Input } from "../../../../components/ui/Input";
import { formatarPreco } from "../../../../utils/formatarPreco";
import {
  emCentavos,
  type DadosBairro,
  type GrupoFrete,
} from "../../useFretePainel";
import { MenuEscolha } from "../MenuEscolha";
import { Dialogo } from "./Dialogo";
import { mensagemDeErro } from "./formularioGrupo";
import styles from "./frete.module.css";

const CIDADES: [string, string][] = [
  ["Cabedelo", "Cabedelo"],
  ["João Pessoa", "João Pessoa"],
];

interface DialogoBairroProps {
  aberto: boolean;
  grupos: GrupoFrete[];
  onSalvar: (dados: DadosBairro) => Promise<void>;
  onFechar: () => void;
}

export function DialogoBairro({
  aberto,
  grupos,
  onSalvar,
  onFechar,
}: DialogoBairroProps) {
  return (
    <Dialogo
      aberto={aberto}
      titulo="Novo bairro"
      apoio="O bairro passa a cobrar o valor e o prazo do grupo escolhido."
      onFechar={onFechar}
    >
      {/* Montado só com o diálogo aberto: cada abertura começa do zero. */}
      <CorpoBairro grupos={grupos} onSalvar={onSalvar} onFechar={onFechar} />
    </Dialogo>
  );
}

function CorpoBairro({
  grupos,
  onSalvar,
  onFechar,
}: Omit<DialogoBairroProps, "aberto">) {
  const [cidade, setCidade] = useState("");
  const [nome, setNome] = useState("");
  const [grupo, setGrupo] = useState("");
  const [erros, setErros] = useState<{
    cidade?: string;
    nome?: string;
    grupo?: string;
  }>({});
  const [falha, setFalha] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const opcoesGrupo = grupos.map((g): [string, string] => [
    g.id,
    `${g.nome} · ${formatarPreco(emCentavos(g.valor))}`,
  ]);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const encontrados = {
      cidade: cidade ? undefined : "Escolha a cidade.",
      nome: nome.trim() ? undefined : "Digite o nome do bairro.",
      grupo: grupo ? undefined : "Escolha o grupo de frete.",
    };
    setErros(encontrados);
    if (encontrados.cidade || encontrados.nome || encontrados.grupo) return;
    setOcupado(true);
    setFalha("");
    try {
      await onSalvar({ city: cidade, name: nome.trim(), zoneId: grupo });
    } catch (err) {
      setFalha(mensagemDeErro(err));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <form onSubmit={enviar} noValidate style={{ display: "contents" }}>
      <div className={styles.campos}>
        <MenuEscolha
          rotulo="Cidade"
          opcoes={CIDADES}
          atual={cidade}
          onEscolher={(v) => {
            setCidade(v);
            setErros((x) => ({ ...x, cidade: undefined }));
          }}
          campo={{
            obrigatorio: true,
            placeholder: "Escolha a cidade",
            erro: erros.cidade,
          }}
        />
        <Input
          rotulo="Nome do bairro"
          obrigatorio
          value={nome}
          maxLength={80}
          erro={erros.nome}
          placeholder="Ex.: Ponta de Matos"
          onChange={(e) => {
            setNome(e.target.value);
            setErros((x) => ({ ...x, nome: undefined }));
          }}
        />
        <MenuEscolha
          rotulo="Grupo de frete"
          opcoes={opcoesGrupo}
          atual={grupo}
          onEscolher={(v) => {
            setGrupo(v);
            setErros((x) => ({ ...x, grupo: undefined }));
          }}
          campo={{
            obrigatorio: true,
            placeholder: "Escolha o grupo",
            erro: erros.grupo,
          }}
        />
      </div>

      {falha && (
        <p className={styles.erroGeral} role="alert">
          {falha}
        </p>
      )}

      <div className={styles.acoesDialogo}>
        <Button
          type="button"
          variante="contorno"
          tamanho="compacto"
          onClick={onFechar}
          disabled={ocupado}
        >
          Cancelar
        </Button>
        <Button type="submit" tamanho="compacto" carregando={ocupado}>
          Adicionar bairro
        </Button>
      </div>
    </form>
  );
}
