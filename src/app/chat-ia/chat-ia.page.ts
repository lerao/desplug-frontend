import {
  AfterViewChecked,
  ChangeDetectorRef,
  Component,
  OnInit,
  ViewChild,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, finalize, from, map, of, switchMap, throwError, timeout } from 'rxjs';
import {
  IonButton,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonInput,
  IonSelect,
  IonSelectOption,
  IonTextarea,
  NavController
} from '@ionic/angular';
import {
  AdaptacaoPlanoRequest,
  AdaptacaoPlanoResponse,
  EtapaEnsino,
  HabilidadeBncc,
  PlanoAula,
  PlanoAulaRequest,
  PlanoAulaService,
  TipoAtividade
} from '../services/plano-aula.service';
import {
  LessonPlan,
  normalizeLessonPlan,
  teachingStageForGrade,
  toApiActivityType
} from '../plano-ia/lesson-plan-adaptation.model';

interface Mensagem {
  texto: string;
  autor: 'usuario' | 'ia';
  etiqueta?: string;
}

interface ContextoAdaptacaoForm {
  serie: string;
  duracao: string;
  tipoAtividade: string;
  componentesCurriculares: string;
  materiaisDisponiveis: string;
  descricaoMetodologia: string;
  habilidadeFoco: string;
  descricaoCriteriosAvaliacao: string;
  observacoes: string;
}

@Component({
  selector: 'app-chat-ia',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    IonButton,
    IonContent,
    IonFooter,
    IonHeader,
    IonIcon,
    IonInput,
    IonSelect,
    IonSelectOption,
    IonTextarea
  ],
  templateUrl: './chat-ia.page.html',
  styleUrls: ['./chat-ia.page.scss']
})
export class ChatIaPage implements OnInit, AfterViewChecked {
  @ViewChild(IonContent)
  chatContent!: IonContent;

  private readonly planoAulaService: PlanoAulaService;
  private readonly router: Router;
  private readonly route = inject(ActivatedRoute);
  private readonly navCtrl = inject(NavController, { optional: true });
  private readonly cdr = inject(ChangeDetectorRef);
  private ultimoPlanoPersistido: {
    idBase: number;
    idSalvo: number;
    planoAdaptado: LessonPlan;
  } | null = null;

  readonly seriesFundamentalI = [
    '1º ano',
    '2º ano',
    '3º ano',
    '4º ano',
    '5º ano'
  ];

  readonly seriesFundamentalII = [
    '6º ano',
    '7º ano',
    '8º ano',
    '9º ano'
  ];

  readonly seriesEnsinoMedio = [
    '1º ano do Ensino Médio',
    '2º ano do Ensino Médio',
    '3º ano do Ensino Médio'
  ];

  readonly selectPopoverOptions = {
    cssClass: 'desplugai-select-popover',
    reference: 'trigger',
    size: 'cover',
    side: 'bottom',
    alignment: 'start'
  };

  readonly tiposAtividade = [
    'Plano de Aula',
    'Desplugada',
    'Maker',
    'Digital'
  ];

  planoBase: PlanoAula | null = null;
  habilidades: HabilidadeBncc[] = [];
  serie = '';
  duracaoOriginal = '';
  minutosDuracao: string | number = '';
  quantidadeAulas: string | number = '';
  tipoAtividade = '';
  componentesCurriculares = '';
  habilidadeFoco = '';
  materiaisDisponiveis = '';
  descricaoMetodologia = '';
  descricaoCriteriosAvaliacao = '';
  observacoes = '';
  mensagem = '';
  carregando = false;
  carregandoHabilidades = false;
  fluxoIniciado = false;
  precisaRolar = false;
  erroContexto = '';
  erroHabilidades = '';
  erroRequisicao = '';
  mensagens: Mensagem[] = [];

  constructor(
    planoAulaService: PlanoAulaService,
    router: Router
  ) {
    this.planoAulaService = planoAulaService;
    this.router = router;
  }

  get tiposAtividadeDisponiveis(): string[] {
    return this.tipoAtividade && !this.tiposAtividade.includes(this.tipoAtividade)
      ? [this.tipoAtividade, ...this.tiposAtividade]
      : this.tiposAtividade;
  }

  get podeSolicitarAdaptacao(): boolean {
    const id = this.planoBase?.id;
    return !!this.planoBase &&
      Number.isSafeInteger(id) &&
      (id ?? 0) > 0 &&
      !!this.serie.trim() &&
      !!this.habilidadeFoco.trim() &&
      !this.carregando &&
      !this.erroContexto;
  }

  ngOnInit(): void {
    const routeIdRaw = this.route.snapshot.paramMap.get('id');
    const routeId = routeIdRaw ? Number(routeIdRaw) : NaN;
    const possuiRouteId = Number.isSafeInteger(routeId) && routeId > 0;

    const navigationState = this.router.getCurrentNavigation()?.extras.state;
    const candidates: unknown[] = [
      navigationState?.['planoBaseAdaptacao']
    ];

    try {
      candidates.push(this.planoAulaService.consumirPlanoBaseAdaptacao());
    } catch (erro: unknown) {
      console.error('Não foi possível recuperar os dados de navegação do plano.', erro);
    }

    candidates.push(history.state?.planoBaseAdaptacao);

    const plano = candidates.find((candidate) =>
      this.isPlanoBaseValido(candidate) &&
      (!possuiRouteId || candidate.id === routeId)
    );

    if (this.isPlanoBaseValido(plano)) {
      this.inicializarPlanoBase(plano);
      return;
    }

    if (possuiRouteId) {
      this.carregando = true;
      this.mensagens = [{
        texto: 'Carregando os dados do plano de aula selecionado...',
        autor: 'ia'
      }];
      this.planoAulaService.getPlanoPorId(routeId)
        .pipe(
          timeout(30000),
          finalize(() => {
            this.carregando = false;
            this.cdr.markForCheck();
          })
        )
        .subscribe({
          next: (planoCarregado) => {
            if (!this.isPlanoBaseValido(planoCarregado)) {
              this.definirErroPlanoBaseInvalido();
              return;
            }
            this.inicializarPlanoBase(planoCarregado);
            this.cdr.markForCheck();
          },
          error: (erro: unknown) => {
            console.error('Não foi possível carregar o plano selecionado.', erro);
            this.definirErroPlanoBaseInvalido();
            this.cdr.markForCheck();
          }
        });
      return;
    }

    this.definirErroPlanoBaseInvalido();
  }

  private definirErroPlanoBaseInvalido(): void {
    this.erroContexto =
      'Não foi possível identificar um plano de aula válido para adaptação. Volte à tela do plano e inicie a adaptação novamente.';
    this.mensagens = [{
      texto: this.erroContexto,
      autor: 'ia'
    }];
  }

  private inicializarPlanoBase(plano: PlanoAula): void {
    this.erroContexto = '';
    this.ultimoPlanoPersistido = null;
    this.planoBase = plano;
    this.serie = this.normalizarSerieOriginal(
      plano.anosIndicados,
      plano.etapaEnsino
    );
    this.duracaoOriginal = plano.duracao?.trim() ?? '';
    this.minutosDuracao = this.extrairMinutosDuracao(this.duracaoOriginal);
    this.quantidadeAulas =
      this.duracaoOriginal.match(/(\d+(?:[.,]\d+)?)\s*aulas?\b/i)?.[1] ?? '';
    this.tipoAtividade = plano.tipoAtividade ?? '';
    this.componentesCurriculares = plano.componentesCurriculares ?? '';
    this.habilidadeFoco = plano.habilidadesBncc?.[0]?.codigo ?? '';
    this.materiaisDisponiveis = '';
    this.descricaoMetodologia = '';
    this.descricaoCriteriosAvaliacao = '';
    this.observacoes = '';
    this.mensagens = [this.mensagemInicial(plano.titulo)];
    this.carregarHabilidades();
  }

  ngAfterViewChecked(): void {
    if (this.precisaRolar) {
      this.rolarParaBaixo();
      this.precisaRolar = false;
    }
  }

  iniciarAdaptacao(): void {
    if (!this.planoBase || this.fluxoIniciado) {
      return;
    }

    this.fluxoIniciado = true;
    this.mensagens.push({
      texto:
        'Ótimo! Primeiro, vamos definir o que você deseja modificar no plano. ' +
        'Os campos já estarão preenchidos com as informações do planejamento original. ' +
        'Altere somente aquilo que deseja adaptar.',
      autor: 'ia'
    });
    this.precisaRolar = true;
    this.cdr.markForCheck();
  }

  enviarMensagem(): void {
    const texto = this.mensagem.trim();

    if (!texto || this.carregando || !this.fluxoIniciado) {
      return;
    }

    this.mensagens.push({
      texto,
      autor: 'usuario'
    });

    this.mensagem = '';
    this.carregando = true;
    this.erroRequisicao = '';
    this.precisaRolar = true;

    setTimeout(() => {
      this.mensagens.push({
        texto: this.gerarResposta(texto),
        autor: 'ia',
        etiqueta: 'contexto atualizado'
      });

      this.carregando = false;
      this.precisaRolar = true;
      this.cdr.markForCheck();
    }, 1000);
  }

  limparConversa(): void {
    this.mensagens = this.planoBase
      ? [
          this.mensagemInicial(this.planoBase.titulo),
          ...(this.fluxoIniciado
            ? [{
                texto:
                  'Ótimo! Primeiro, vamos definir o que você deseja modificar no plano. ' +
                  'Os campos já estarão preenchidos com as informações do planejamento original. ' +
                  'Altere somente aquilo que deseja adaptar.',
                autor: 'ia' as const
              }]
            : [])
        ]
      : [{
          texto: this.erroContexto,
          autor: 'ia'
        }];
    this.precisaRolar = true;
  }

  gerarPlanoAula(): void {
    const planoBase = this.planoBase;

    if (
      this.carregando ||
      !this.fluxoIniciado ||
      !planoBase ||
      !Number.isSafeInteger(planoBase.id) ||
      planoBase.id <= 0
    ) {
      this.erroContexto =
        'Não é possível adaptar o plano sem um identificador válido do plano original.';
      return;
    }

    const idPlanoBase = planoBase.id;

    if (
      this.ultimoPlanoPersistido &&
      this.ultimoPlanoPersistido.idBase === idPlanoBase
    ) {
      const pendente = this.ultimoPlanoPersistido;
      this.carregando = true;
      this.erroRequisicao = '';
      this.cdr.markForCheck();

      from(this.navegarParaPlanoAdaptado(pendente.idSalvo, pendente.planoAdaptado))
        .pipe(
          finalize(() => {
            this.carregando = false;
            this.cdr.markForCheck();
          })
        )
        .subscribe({
          next: (navegou) => {
            if (navegou) {
              this.ultimoPlanoPersistido = null;
            } else {
              this.erroRequisicao =
                `A adaptação já foi salva (ID #${pendente.idSalvo}), mas não foi possível abrir a tela de edição. Tente novamente.`;
              this.adicionarErroNaConversa(this.erroRequisicao);
            }
            this.cdr.markForCheck();
          },
          error: (erro: unknown) => {
            console.error('Não foi possível abrir o plano adaptado já salvo.', erro);
            this.erroRequisicao =
              `A adaptação já foi salva (ID #${pendente.idSalvo}), mas não foi possível abrir a tela de edição. Tente novamente.`;
            this.adicionarErroNaConversa(this.erroRequisicao);
          }
        });
      return;
    }

    if (!this.habilidadeFoco.trim()) {
      this.erroRequisicao = 'Selecione uma habilidade BNCC para orientar a adaptação.';
      return;
    }

    if (!this.serie.trim()) {
      this.erroRequisicao = 'Selecione a série da turma para identificar a etapa de ensino.';
      return;
    }

    const minutosDuracao = String(this.minutosDuracao ?? '').trim();
    const quantidadeAulas = String(this.quantidadeAulas ?? '').trim();
    const duracaoSolicitada = [
      minutosDuracao ? `${minutosDuracao} minutos` : '',
      quantidadeAulas ? `${quantidadeAulas} aulas` : ''
    ].filter(Boolean).join(' e ') || this.duracaoOriginal.trim();

    const contexto: ContextoAdaptacaoForm = {
      serie: this.serie.trim(),
      duracao: duracaoSolicitada,
      tipoAtividade: this.tipoAtividade.trim(),
      componentesCurriculares: this.componentesCurriculares.trim(),
      materiaisDisponiveis: this.materiaisDisponiveis.trim(),
      descricaoMetodologia: this.descricaoMetodologia.trim(),
      habilidadeFoco: this.habilidadeFoco.trim(),
      descricaoCriteriosAvaliacao: this.descricaoCriteriosAvaliacao.trim(),
      observacoes: this.observacoes.trim()
    };

    const instrucoes = [
      'Contexto do plano e personalização solicitada:',
      `Título do plano: ${planoBase.titulo}`,
      planoBase.anosIndicados?.trim()
        ? `Série original do plano: ${planoBase.anosIndicados.trim()}`
        : '',
      `Ano/série solicitada: ${contexto.serie}`,
      this.duracaoOriginal
        ? `Duração original do plano: ${this.duracaoOriginal}`
        : '',
      contexto.duracao
        ? `Duração solicitada: ${contexto.duracao}`
        : this.duracaoOriginal
          ? ''
          : 'Duração solicitada: não informada',
      `Tipo de atividade: ${contexto.tipoAtividade}`,
      `Etapa identificada automaticamente pela série: ${teachingStageForGrade(contexto.serie)}`,
      `Componentes curriculares: ${contexto.componentesCurriculares}`,
      contexto.descricaoMetodologia
        ? `Descrição da metodologia (oriente a elaboração das estratégias e atividades do plano): ${contexto.descricaoMetodologia}`
        : '',
      contexto.descricaoCriteriosAvaliacao
        ? `Descrição dos critérios de avaliação (oriente a elaboração das formas e instrumentos de avaliação): ${contexto.descricaoCriteriosAvaliacao}`
        : '',
      contexto.observacoes
        ? `Observações adicionais: ${contexto.observacoes}`
        : '',
      ...this.mensagens
        .filter((item) => item.autor === 'usuario')
        .map((item) => `Orientação informada no chat: ${item.texto}`)
    ].filter(Boolean);

    const dados: AdaptacaoPlanoRequest = {
      materiaisDisponiveis: contexto.materiaisDisponiveis,
      perfilTurma: '',
      habilidadeFoco: contexto.habilidadeFoco,
      observacoesInstrucoes: instrucoes.join('\n')
    };

    this.carregando = true;
    this.erroRequisicao = '';
    this.precisaRolar = true;
    this.cdr.markForCheck();

    this.planoAulaService.adaptarPlano(idPlanoBase, dados)
      .pipe(
        timeout(120000),
        switchMap((resposta) => this.persistirAdaptacaoSeNecessario(resposta, planoBase, contexto)),
        switchMap(({ resposta, idSalvo, statusSalvo }) => {
          if (!Number.isSafeInteger(idSalvo) || idSalvo <= 0) {
            return throwError(() =>
              new Error('O servidor não retornou um plano adaptado válido com novo ID persistido.')
            );
          }

          if (idSalvo === idPlanoBase) {
            return throwError(() =>
              new Error('O servidor retornou o mesmo ID do plano original. A adaptação precisa gerar um novo plano independente.')
            );
          }

          const planoAdaptado = this.mapearResposta(
            {
              ...resposta,
              id: idSalvo,
              statusPublicacao: statusSalvo
            },
            planoBase,
            contexto
          );

          this.ultimoPlanoPersistido = {
            idBase: idPlanoBase,
            idSalvo,
            planoAdaptado
          };

          try {
            localStorage.setItem('desplugai-plan', JSON.stringify(planoAdaptado));
          } catch (erro: unknown) {
            console.error('Não foi possível salvar o plano adaptado no navegador.', erro);
          }

          return from(this.navegarParaPlanoAdaptado(idSalvo, planoAdaptado)).pipe(
            map((navegou) => ({ navegou, idSalvo }))
          );
        }),
        finalize(() => {
          this.carregando = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: ({ navegou, idSalvo }) => {
          if (navegou) {
            this.ultimoPlanoPersistido = null;
          } else {
            this.erroRequisicao =
              `A adaptação foi salva (ID #${idSalvo}), mas não foi possível abrir a tela de edição. Clique novamente para abrir sem duplicar.`;
            this.adicionarErroNaConversa(this.erroRequisicao);
          }
          this.cdr.markForCheck();
        },
        error: (erro: unknown) => {
          console.error('Não foi possível adaptar o plano de aula.', erro);
          this.erroRequisicao = this.obterMensagemErro(erro);
          this.adicionarErroNaConversa(this.erroRequisicao);
        }
      });
  }

  private async navegarParaPlanoAdaptado(
    idSalvo: number,
    planoAdaptado: LessonPlan
  ): Promise<boolean> {
    const extras = { state: { planoAdaptado } };

    if (this.navCtrl) {
      try {
        return await this.navCtrl.navigateForward(
          ['/plano-ia', idSalvo],
          { ...extras, animated: false }
        );
      } catch (erro: unknown) {
        console.error('Falha na navegação via NavController, tentando Router.', erro);
      }
    }

    return this.router.navigate(['/plano-ia', idSalvo], extras);
  }

  private persistirAdaptacaoSeNecessario(
    resposta: AdaptacaoPlanoResponse,
    planoBase: PlanoAula,
    contexto: ContextoAdaptacaoForm
  ): Observable<{ resposta: Partial<AdaptacaoPlanoResponse>; idSalvo: number; statusSalvo: string }> {
    if (!this.isRespostaValida(resposta)) {
      return throwError(() =>
        new Error('O servidor não retornou uma adaptação válida.')
      );
    }

    if (resposta.id === planoBase.id) {
      return throwError(() =>
        new Error('O servidor retornou o mesmo ID do plano original. A adaptação precisa gerar um novo plano independente.')
      );
    }

    if (
      typeof resposta.id === 'number' &&
      Number.isSafeInteger(resposta.id) &&
      resposta.id > 0
    ) {
      return of({
        resposta,
        idSalvo: resposta.id,
        statusSalvo: resposta.statusPublicacao ?? 'PENDENTE_MODERACAO'
      });
    }

    return this.resolverHabilidadesIdsParaPersistencia(resposta, planoBase, contexto).pipe(
      switchMap((habilidadesIds) => {
        if (habilidadesIds.length === 0) {
          return throwError(() =>
            new Error('Não foi possível identificar uma habilidade BNCC válida para salvar o plano adaptado.')
          );
        }

        const payload = this.montarRequisicaoCadastroAdaptado(
          resposta,
          planoBase,
          contexto,
          habilidadesIds
        );

        return this.planoAulaService.cadastrarPlano(payload).pipe(
          timeout(60000),
          map((salvo) => {
            const idSalvo = Number(salvo?.id);
            if (!Number.isSafeInteger(idSalvo) || idSalvo <= 0) {
              throw new Error('O servidor não retornou um plano adaptado válido com novo ID persistido.');
            }
            if (idSalvo === planoBase.id) {
              throw new Error('O servidor retornou o mesmo ID do plano original. A adaptação precisa gerar um novo plano independente.');
            }
            return {
              resposta,
              idSalvo,
              statusSalvo: salvo.statusPublicacao ?? 'PENDENTE_MODERACAO'
            };
          })
        );
      })
    );
  }

  private resolverHabilidadesIdsParaPersistencia(
    resposta: Partial<AdaptacaoPlanoResponse>,
    planoBase: PlanoAula,
    contexto: ContextoAdaptacaoForm
  ): Observable<number[]> {
    const coletarIdsLocais = (catalogo: HabilidadeBncc[]): number[] => {
      const ids = new Set<number>();
      const catalogoPorCodigo = new Map(
        catalogo.map((item) => [item.codigo.trim().toUpperCase(), item.id])
      );

      for (const item of planoBase.habilidadesBncc ?? []) {
        if (Number.isSafeInteger(item.id) && item.id > 0 && item.codigo?.trim()) {
          catalogoPorCodigo.set(item.codigo.trim().toUpperCase(), item.id);
        }
      }

      if (contexto.habilidadeFoco.trim()) {
        const idFoco = catalogoPorCodigo.get(contexto.habilidadeFoco.trim().toUpperCase());
        if (idFoco && idFoco > 0) {
          ids.add(idFoco);
        }
      }

      for (const item of resposta.habilidadesPlano ?? []) {
        const idDireto = item?.habilidade?.id;
        if (typeof idDireto === 'number' && Number.isSafeInteger(idDireto) && idDireto > 0) {
          ids.add(idDireto);
          continue;
        }
        const codigo = item?.habilidade?.codigo?.trim().toUpperCase();
        if (codigo) {
          const idCatalogo = catalogoPorCodigo.get(codigo);
          if (idCatalogo && idCatalogo > 0) {
            ids.add(idCatalogo);
          }
        }
      }

      if (ids.size === 0) {
        for (const item of planoBase.habilidadesBncc ?? []) {
          if (Number.isSafeInteger(item.id) && item.id > 0) {
            ids.add(item.id);
          }
        }
      }

      return [...ids];
    };

    const idsAtuais = coletarIdsLocais(this.habilidades);
    if (idsAtuais.length > 0) {
      return of(idsAtuais);
    }

    return this.planoAulaService.getHabilidades(0, 500).pipe(
      timeout(30000),
      map((catalogo) => {
        this.habilidades = catalogo;
        return coletarIdsLocais(catalogo);
      })
    );
  }

  private montarRequisicaoCadastroAdaptado(
    resposta: Partial<AdaptacaoPlanoResponse>,
    planoBase: PlanoAula,
    contexto: ContextoAdaptacaoForm,
    habilidadesIds: number[]
  ): PlanoAulaRequest {
    const tipoAtividade: TipoAtividade = resposta.tipoAtividade ??
      this.converterTipoAtividadeParaApi(contexto.tipoAtividade || planoBase.tipoAtividade);
    const etapaEnsino: EtapaEnsino = resposta.etapaEnsino ??
      this.converterEtapaEnsinoParaApi(contexto.serie, planoBase.etapaEnsino);

    const imagemCapa = (resposta.imagemCapa ?? '').trim() ||
      (planoBase.imagemCapa && planoBase.imagemCapa !== '/assets/image/logo.png'
        ? planoBase.imagemCapa
        : '');

    return {
      titulo: this.textoOu(resposta.titulo, planoBase.titulo),
      resumo: this.textoOu(resposta.resumo, planoBase.resumo, 'Plano de aula adaptado com IA.'),
      tipoAtividade,
      etapaEnsino,
      anosIndicados: this.textoOu(contexto.serie, resposta.anosIndicados, planoBase.anosIndicados, 'Não informado'),
      duracao: this.textoOu(contexto.duracao, resposta.duracao, planoBase.duracao, '50 minutos'),
      componentesCurriculares: this.textoOu(
        contexto.componentesCurriculares,
        resposta.componentesCurriculares,
        planoBase.componentesCurriculares,
        'Computação'
      ),
      materiaisNecessarios: this.textoOu(
        resposta.materiaisNecessarios,
        contexto.materiaisDisponiveis,
        planoBase.materiaisNecessarios,
        planoBase.materiais?.join('\n'),
        'Materiais disponíveis em sala de aula.'
      ),
      metodologia: this.textoOu(
        resposta.metodologia,
        contexto.descricaoMetodologia,
        planoBase.metodologia,
        planoBase.comoRealizar,
        'Desenvolvimento prático orientado pelo professor.'
      ),
      criteriosAvaliacao: this.textoOu(
        resposta.criteriosAvaliacao,
        contexto.descricaoCriteriosAvaliacao,
        planoBase.criteriosAvaliacao,
        planoBase.descricaoCompleta?.replace(/^Critérios de avaliação:\s*/i, ''),
        'Avaliação formativa alinhada aos objetivos da aula.'
      ),
      imagemCapa,
      habilidadesPlano: habilidadesIds.map((id) => ({
        habilidade: { id }
      })),
      planoOrigem: { id: planoBase.id },
      isGeradoIA: true,
      isDerivado: true
    };
  }

  private converterTipoAtividadeParaApi(valor: string): TipoAtividade {
    try {
      return toApiActivityType(valor);
    } catch {
      return 'PLANO_AULA';
    }
  }

  private converterEtapaEnsinoParaApi(
    serie: string,
    etapaBase: PlanoAula['etapaEnsino']
  ): EtapaEnsino {
    const normalizado = `${serie} ${etapaBase ?? ''}`.toLocaleLowerCase('pt-BR');
    if (normalizado.includes('infantil')) return 'EDUCACAO_INFANTIL';
    if (normalizado.includes('médio')) return 'ENSINO_MEDIO';
    const ano = Number.parseInt(serie, 10);
    if (normalizado.includes('iniciais') || (ano >= 1 && ano <= 5)) {
      return 'FUNDAMENTAL_INICIAIS';
    }
    return 'FUNDAMENTAL_FINAIS';
  }

  pressionarTecla(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.enviarMensagem();
    }
  }

  private carregarHabilidades(): void {
    this.carregandoHabilidades = true;
    this.planoAulaService.getHabilidades(0, 500).subscribe({
      next: (habilidades) => {
        this.habilidades = habilidades;
        this.incluirHabilidadeBaseSeNecessario();
        this.carregandoHabilidades = false;
        this.cdr.markForCheck();
      },
      error: (erro: unknown) => {
        console.error('Não foi possível carregar as habilidades BNCC.', erro);
        this.incluirHabilidadeBaseSeNecessario();
        this.erroHabilidades =
          'Não foi possível carregar outras habilidades BNCC. A habilidade do plano original permanece disponível.';
        this.carregandoHabilidades = false;
        this.cdr.markForCheck();
      }
    });
  }

  private incluirHabilidadeBaseSeNecessario(): void {
    const habilidadeBase = this.planoBase?.habilidadesBncc?.find(
      (habilidade) => habilidade.codigo === this.habilidadeFoco
    );

    if (
      habilidadeBase &&
      !this.habilidades.some((habilidade) => habilidade.codigo === habilidadeBase.codigo)
    ) {
      this.habilidades = [
        {
          id: habilidadeBase.id,
          codigo: habilidadeBase.codigo,
          descricao: habilidadeBase.descricao,
          eixoComputacao: habilidadeBase.eixoComputacao,
          componenteCurricular: ''
        },
        ...this.habilidades
      ];
    }
  }

  private normalizarSerieOriginal(
    anosIndicados: string | null | undefined,
    etapaEnsino: PlanoAula['etapaEnsino']
  ): string {
    if (!anosIndicados) {
      return '';
    }

    const texto = anosIndicados.trim();
    const ano = texto.match(/^\s*(\d{1,2})\s*[º°]?\s*ano\b/i);
    if (!ano) {
      return '';
    }

    const numeroAno = Number(ano[1]);
    if (numeroAno < 1 || numeroAno > 9) {
      return '';
    }

    const textoMinusculo = texto.toLocaleLowerCase('pt-BR');
    const mencionaFundamental = textoMinusculo.includes('ensino fundamental');
    const mencionaMedio = textoMinusculo.includes('ensino médio');
    const ensinoMedio =
      mencionaMedio || (!mencionaFundamental && etapaEnsino === 'Ensino Médio');

    if (ensinoMedio) {
      return numeroAno <= 3 ? `${numeroAno}º ano do Ensino Médio` : '';
    }

    return `${numeroAno}º ano`;
  }

  private extrairMinutosDuracao(duracao: string): string {
    const minutos = duracao.match(
      /(\d+(?:[.,]\d+)?)\s*(?:min\b|minutos?\b)/i
    )?.[1] ?? '';
    const horas = duracao.match(
      /(\d+(?:[.,]\d+)?)\s*(?:h\b|horas?\b)/i
    )?.[1] ?? '';
    if (!minutos && !horas) {
      return '';
    }

    const minutosTotais =
      Number(minutos.replace(',', '.') || 0) +
      Number(horas.replace(',', '.') || 0) * 60;
    return String(Number(minutosTotais.toFixed(2)));
  }

  private mensagemInicial(nomePlano: string): Mensagem {
    return {
      texto:
        `Olá! Vamos adaptar seu plano de aula ${nomePlano}?\n\n` +
        'Vou ajudar você a personalizar esse planejamento de acordo com a realidade da sua turma. ' +
        'Podemos modificar a série, os materiais disponíveis, a metodologia, ' +
        'os critérios de avaliação, as habilidades da BNCC e outras informações.',
      autor: 'ia'
    };
  }

  private isPlanoBaseValido(value: unknown): value is PlanoAula {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return false;
    }

    const plano = value as Partial<PlanoAula>;
    return Number.isSafeInteger(plano.id) &&
      (plano.id ?? 0) > 0 &&
      typeof plano.titulo === 'string' &&
      !!plano.titulo.trim() &&
      !!plano.autor &&
      typeof plano.autor.nome === 'string';
  }

  private isRespostaValida(
    value: unknown
  ): value is Partial<AdaptacaoPlanoResponse> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return false;
    }

    const resposta = value as Partial<AdaptacaoPlanoResponse>;
    const camposTexto: unknown[] = [
      resposta.titulo,
      resposta.resumo,
      resposta.anosIndicados,
      resposta.duracao,
      resposta.componentesCurriculares,
      resposta.materiaisNecessarios,
      resposta.metodologia,
      resposta.criteriosAvaliacao
    ];
    const possuiConteudo = camposTexto.some(
      (campo) => typeof campo === 'string' && !!campo.trim()
    );

    const idValidoOuNulo = resposta.id === undefined ||
      resposta.id === null ||
      (typeof resposta.id === 'number' &&
        Number.isSafeInteger(resposta.id) &&
        resposta.id > 0);

    return possuiConteudo &&
      camposTexto.every((campo) =>
        campo === undefined || campo === null || typeof campo === 'string'
      ) &&
      idValidoOuNulo &&
      (resposta.tipoAtividade == null ||
        ['PLANO_AULA', 'ATIVIDADE_DESPLUGADA', 'PROJETO_MAKER', 'ATIVIDADE_DIGITAL']
          .includes(resposta.tipoAtividade)) &&
      (resposta.etapaEnsino == null ||
        ['EDUCACAO_INFANTIL', 'FUNDAMENTAL_INICIAIS', 'FUNDAMENTAL_FINAIS', 'ENSINO_MEDIO']
          .includes(resposta.etapaEnsino)) &&
      (resposta.habilidadesPlano == null ||
        (Array.isArray(resposta.habilidadesPlano) &&
          resposta.habilidadesPlano.every((item) =>
            typeof item?.habilidade?.codigo === 'string' &&
            typeof item.habilidade.descricao === 'string'
          )));
  }

  private mapearResposta(
    resposta: Partial<AdaptacaoPlanoResponse>,
    planoBase: PlanoAula,
    contexto: ContextoAdaptacaoForm
  ): LessonPlan {
    const etapasEnsino: Record<EtapaEnsino, string> = {
      EDUCACAO_INFANTIL: 'Educação Infantil',
      FUNDAMENTAL_INICIAIS: 'Ensino Fundamental — Anos Iniciais',
      FUNDAMENTAL_FINAIS: 'Ensino Fundamental — Anos Finais',
      ENSINO_MEDIO: 'Ensino Médio'
    };
    const tiposAtividade: Record<TipoAtividade, string> = {
      PLANO_AULA: 'Plano de Aula',
      ATIVIDADE_DESPLUGADA: 'Atividade Desplugada',
      PROJETO_MAKER: 'Projeto Maker',
      ATIVIDADE_DIGITAL: 'Atividade Digital'
    };
    const statusResposta = resposta.statusPublicacao;
    const status: LessonPlan['status'] =
      statusResposta === 'PUBLICADO' ||
      statusResposta === 'ARQUIVADO' ||
      statusResposta === 'RASCUNHO'
        ? statusResposta
        : 'PENDENTE_MODERACAO';
    const habilidadesRetornadas = (resposta.habilidadesPlano ?? []).map((item) => ({
      ...(Number.isSafeInteger(item.habilidade.id) && item.habilidade.id > 0
        ? { id: item.habilidade.id }
        : {}),
      code: item.habilidade.codigo,
      title: item.habilidade.codigo,
      description: item.habilidade.descricao
    }));
    const habilidadesBase = planoBase.habilidadesBncc ?? [];
    const habilidadesFallback = habilidadesRetornadas.length > 0
      ? habilidadesRetornadas
      : habilidadesBase.map((item) => ({
          ...(Number.isSafeInteger(item.id) && item.id > 0 ? { id: item.id } : {}),
          code: item.codigo,
          title: item.codigo,
          description: item.descricao
        }));
    const habilidadeFoco = this.habilidades.find(
      (item) => item.codigo === contexto.habilidadeFoco
    ) ?? habilidadesBase.find(
      (item) => item.codigo === contexto.habilidadeFoco
    );
    const habilidadeFallbackFoco = habilidadesFallback.find(
      (item) => item.code === contexto.habilidadeFoco
    );
    const idHabilidadeSelecionada = habilidadeFoco?.id ?? habilidadeFallbackFoco?.id;
    const habilidadeSelecionada = contexto.habilidadeFoco
      ? {
          ...(typeof idHabilidadeSelecionada === 'number' &&
          Number.isSafeInteger(idHabilidadeSelecionada) &&
          idHabilidadeSelecionada > 0
            ? { id: idHabilidadeSelecionada }
            : {}),
          code: contexto.habilidadeFoco,
          title: contexto.habilidadeFoco,
          description: habilidadeFoco?.descricao ??
            habilidadeFallbackFoco?.description ??
            ''
        }
      : null;
    const habilidades = habilidadeSelecionada
      ? [
          habilidadeSelecionada,
          ...habilidadesFallback.filter(
            (item) => item.code !== habilidadeSelecionada.code
          )
        ]
      : habilidadesFallback;
    const metodologia = this.textoOu(
      resposta.metodologia,
      contexto.descricaoMetodologia,
      planoBase.metodologia,
      planoBase.comoRealizar
    );
    const tipoAtividadeResposta = resposta.tipoAtividade
      ? tiposAtividade[resposta.tipoAtividade]
      : '';
    const etapaEnsinoResposta = resposta.etapaEnsino
      ? etapasEnsino[resposta.etapaEnsino]
      : '';

    return normalizeLessonPlan({
      id: resposta.id ?? null,
      status,
      imageCover: resposta.imagemCapa || planoBase.imagemCapa || '',
      title: this.textoOu(resposta.titulo, planoBase.titulo),
      summary: this.textoOu(resposta.resumo, planoBase.resumo),
      grade: contexto.serie ||
        this.textoOu(resposta.anosIndicados, planoBase.anosIndicados),
      teachingStage: contexto.serie
        ? teachingStageForGrade(contexto.serie)
        : this.textoOu(etapaEnsinoResposta, planoBase.etapaEnsino),
      duration: contexto.duracao ||
        this.textoOu(resposta.duracao, planoBase.duracao),
      activityType: contexto.tipoAtividade ||
        this.textoOu(tipoAtividadeResposta, planoBase.tipoAtividade),
      curricularComponents: this.separarLista(
        contexto.componentesCurriculares ||
          this.textoOu(resposta.componentesCurriculares, planoBase.componentesCurriculares)
      ),
      skillCodes: habilidades.map((habilidade) => habilidade.code),
      skillDetails: habilidades,
      methodology: metodologia,
      materials: this.separarLista(
        this.textoOu(
          resposta.materiaisNecessarios,
          planoBase.materiaisNecessarios,
          planoBase.materiais?.join('\n')
        )
      ),
      availableMaterials: this.separarLista(contexto.materiaisDisponiveis),
      classProfile: '',
      assessment: this.textoOu(
        resposta.criteriosAvaliacao,
        contexto.descricaoCriteriosAvaliacao,
        planoBase.criteriosAvaliacao,
        planoBase.descricaoCompleta?.replace(/^Critérios de avaliação:\s*/i, '')
      ),
      generatedByAI: resposta.isGeradoIA ?? true,
      isDerived: resposta.isDerivado ?? true,
      adaptationContextId: null,
      origin: {
        id: planoBase.id,
        title: planoBase.titulo,
        author: planoBase.autor.nome
      }
    });
  }

  private textoOu(...values: Array<string | null | undefined>): string {
    return values.find((value) => typeof value === 'string' && !!value.trim())?.trim() ?? '';
  }

  private separarLista(value: string): string[] {
    return value
      .split(/[\n,;]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  private obterMensagemErro(erro: unknown): string {
    if (erro && typeof erro === 'object' && 'name' in erro &&
        (erro as { name?: unknown }).name === 'TimeoutError') {
      return 'O servidor demorou para responder à adaptação. Tente novamente.';
    }
    if (erro && typeof erro === 'object' && 'error' in erro) {
      const body = (erro as { error?: { message?: unknown } }).error;
      if (typeof body?.message === 'string' && body.message.trim()) {
        return body.message.trim();
      }
    }
    if (erro instanceof Error && !('status' in erro) && erro.message.trim()) {
      return erro.message.trim();
    }
    return 'Não foi possível adaptar o plano. Verifique sua conexão e tente novamente.';
  }

  private adicionarErroNaConversa(texto: string): void {
    this.mensagens.push({
      texto,
      autor: 'ia',
      etiqueta: 'erro na adaptação'
    });
    this.carregando = false;
    this.precisaRolar = true;
    this.cdr.markForCheck();
  }

  private gerarResposta(pergunta: string): string {
    const texto = pergunta.toLowerCase();

    if (
      texto.includes('algoritmo') ||
      texto.includes('programação') ||
      texto.includes('programacao')
    ) {
      return (
        'Claro! Uma atividade interessante é pedir aos alunos que criem ' +
        'um algoritmo para realizar uma tarefa do cotidiano. Essa orientação ' +
        'será considerada quando você solicitar a adaptação.'
      );
    }

    if (texto.includes('bncc')) {
      return (
        'A habilidade selecionada no campo acima orientará a adaptação. ' +
        'Você também pode alterá-la antes de solicitar o plano.'
      );
    }

    if (texto.includes('desplugada') || texto.includes('sem computador')) {
      return (
        'Vou considerar essa orientação ao adaptar o plano. Você também pode ' +
        'registrar os materiais concretos disponíveis no campo acima.'
      );
    }

    return (
      'Entendi. Essa orientação será incluída no contexto enviado para a ' +
      'adaptação do plano.'
    );
  }

  private rolarParaBaixo(): void {
    void this.chatContent?.scrollToBottom(250);
  }
}
