import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Bell,
  BookOpen,
  Bookmark,
  BriefcaseBusiness,
  BriefcaseMedical,
  Building2,
  CalendarDays,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Columns2,
  Copy,
  CreditCard,
  Download,
  Ellipsis,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Gavel,
  HardHat,
  History,
  Info,
  LayoutGrid,
  List,
  LoaderCircle,
  Lock,
  Mail,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  Minus,
  Monitor,
  Package,
  Plus,
  QrCode,
  Radar,
  Scale,
  Search,
  Share2,
  ShieldCheck,
  Shirt,
  SlidersHorizontal,
  SprayCan,
  Tag,
  TriangleAlert,
  UserRound,
  Utensils,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';

/**
 * Ícones do site, todos do Lucide, com o mesmo traço. Os componentes usam estes nomes (o que o ícone quer dizer), não os do
 * pacote: trocar um desenho é trocar uma linha aqui. Sempre decorativos (aria-hidden); o texto ao lado diz o que é.
 */
type P = { className?: string };
const TRACO = 1.75;

function icone(Desenho: LucideIcon) {
  return function Icone({ className }: P) {
    return <Desenho className={className} strokeWidth={TRACO} aria-hidden="true" focusable="false" />;
  };
}

/** Salvar: contorno; salvo, preenchido. */
export function IconeSalvar({ className, cheio = false }: P & { cheio?: boolean }) {
  return <Bookmark className={className} strokeWidth={TRACO} fill={cheio ? 'currentColor' : 'none'} aria-hidden="true" focusable="false" />;
}

export const Lupa = icone(Search);
export const PinoMini = icone(MapPin);
export const Seta = icone(ChevronDown);
export const Planilha = icone(FileSpreadsheet);
export const IconeMapa = icone(MapIcon);
export const IconeCadeado = icone(Lock);
export const IconeLista = icone(List);
export const IconeSino = icone(Bell);
export const IconeEstrela = icone(BadgeCheck);
export const IconeDocumento = icone(FileText);
export const SetaDireita = icone(ArrowRight);
export const IconeMais = icone(Ellipsis);
export const IconeEmail = icone(Mail);
export const IconeFechar = icone(X);
export const IconeExpandir = icone(Maximize2);
export const IconeRecolher = icone(Minimize2);
export const IconeBaixar = icone(Download);
export const IconeGrafico = icone(ChartNoAxesColumn);
export const IconeChevron = icone(ChevronRight);
export const IconeCamisa = icone(Shirt);
export const IconeCapacete = icone(HardHat);
export const IconeBrilho = icone(SprayCan);
export const IconeMonitor = icone(Monitor);
export const IconeTalheres = icone(Utensils);
export const IconeCruz = icone(BriefcaseMedical);
export const IconeGrade = icone(LayoutGrid);
export const IconeFiltro = icone(SlidersHorizontal);
export const IconeCalendario = icone(CalendarDays);
export const IconeRadar = icone(Radar);
export const IconeCheck = icone(Check);
export const SetaEsquerda = icone(ArrowLeft);
export const IconeCartao = icone(CreditCard);
export const IconeQr = icone(QrCode);
export const IconeEscudo = icone(ShieldCheck);
export const IconeRaio = icone(Zap);
export const IconeCopiar = icone(Copy);
export const IconeAlerta = icone(TriangleAlert);
export const IconeGiro = icone(LoaderCircle);
export const IconePredio = icone(Building2);
export const IconeRelogio = icone(Clock);
export const IconeMartelo = icone(Gavel);
export const IconeEtiqueta = icone(Tag);
export const IconeLinkExterno = icone(ExternalLink);
export const IconeCompartilhar = icone(Share2);
export const IconeColunas = icone(Columns2);
export const IconePessoa = icone(UserRound);
export const IconeBalanca = icone(Scale);
export const IconeCaixas = icone(Package);
export const IconeInfo = icone(Info);
export const IconeLivro = icone(BookOpen);
export const IconePasta = icone(FolderOpen);
export const IconeMenos = icone(Minus);
export const IconeSomar = icone(Plus);
export const IconeHistorico = icone(History);
export const IconeMaleta = icone(BriefcaseBusiness);
