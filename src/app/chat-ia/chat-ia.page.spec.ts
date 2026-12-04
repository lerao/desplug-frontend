import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';
import { ChatIaPage } from './chat-ia.page';
import {
  AdaptacaoPlanoResponse,
  PlanoAula,
  PlanoAulaService
} from '../services/plano-aula.service';

describe('ChatIaPage', () => {
  let component: ChatIaPage;
  let fixture: ComponentFixture<ChatIaPage>;
  const planoAulaService = {
    getHabilidades: vi.fn(() => of([
      {
        id: 2,
        codigo: 'EF06CO01',
        descricao: 'Classificar informações',
        eixoComputacao: 'PENSAMENTO_COMPUTACIONAL',
        componenteCurricular: 'Computação'
      },
      {
        id: 9,
        codigo: 'EF07CO01',
        descricao: 'Criar estratégias',
        eixoComputacao: 'PENSAMENTO_COMPUTACIONAL',
        componenteCurricular: 'Computação'
      }
    ])),
    getPlanoPorId: vi.fn(),
    adaptarPlano: vi.fn(),
    cadastrarPlano: vi.fn(),
    consumirPlanoBaseAdaptacao: vi.fn(() => null)
  };

  const criarPlanoBase = (): PlanoAula => ({
    id: 41,
    titulo: 'Plano base real',
    resumo: 'Resumo do plano base',
    imagemCapa: '',
    status: 'Publicado',
    etapaEnsino: 'Anos Finais',
    anosIndicados: '6º ano',
    duracao: '45 minutos',
    eixoBNCC: 'Pensamento Computacional',
    tipoAtividade: 'Desplugada',
    componentesCurriculares: 'Computação',
    materiaisNecessarios: 'Papel e caneta',
    metodologia: 'Metodologia original',
    criteriosAvaliacao: 'Critérios originais',
    autor: { id: 5, nome: 'Professora Exemplo', email: 'prof@example.com' },
    quantidadeFavoritos: 0,
    quantidadeAdaptacoes: 0,
    isGeradoIA: false,
    habilidadesBncc: [{
      id: 2,
      codigo: 'EF06CO01',
      descricao: 'Classificar informações',
      eixoComputacao: 'Pensamento Computacional'
    }]
  });

  beforeEach(async () => {
    planoAulaService.getHabilidades.mockClear();
    planoAulaService.getPlanoPorId.mockReset();
    planoAulaService.adaptarPlano.mockReset();
    planoAulaService.cadastrarPlano.mockReset();
    planoAulaService.consumirPlanoBaseAdaptacao.mockClear();
    history.replaceState({}, '');
    localStorage.removeItem('desplugai-plan');
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({}) } }
        },
        { provide: PlanoAulaService, useValue: planoAulaService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ChatIaPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('does not request an adaptation without a valid base plan', () => {
    component.gerarPlanoAula();

    expect(planoAulaService.adaptarPlano).not.toHaveBeenCalled();
    expect(component.erroContexto).toContain('identificador válido');
  });

  it('loads the selected original plan from the API when opened via route :id', async () => {
    const planoBase = criarPlanoBase();
    planoAulaService.getPlanoPorId.mockReturnValue(of(planoBase));

    fixture.destroy();
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: '41' }) } }
        },
        { provide: PlanoAulaService, useValue: planoAulaService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ChatIaPage);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(planoAulaService.getPlanoPorId).toHaveBeenCalledWith(41);
    expect(component.planoBase?.id).toBe(41);
    expect(component.planoBase?.titulo).toBe('Plano base real');
    expect(component.serie).toBe('6º ano');
  });

  it('adapts with AI (id: null preview), persists via POST /plano-aula, and navigates to /plano-ia/:newId', async () => {
    const planoBase = criarPlanoBase();
    const previaIA: AdaptacaoPlanoResponse = {
      id: null,
      titulo: 'Plano adaptado pela IA',
      resumo: 'Resumo adaptado',
      tipoAtividade: 'ATIVIDADE_DESPLUGADA',
      etapaEnsino: 'FUNDAMENTAL_FINAIS',
      anosIndicados: '7º ano',
      duracao: '50 minutos',
      statusPublicacao: 'PENDENTE_MODERACAO',
      componentesCurriculares: 'Computação',
      materiaisNecessarios: 'Cartões e papel',
      metodologia: 'Passos da metodologia adaptada',
      criteriosAvaliacao: 'Rubrica adaptada',
      habilidadesPlano: [],
      isGeradoIA: true,
      isDerivado: true
    };

    planoAulaService.adaptarPlano.mockReturnValue(of(previaIA));
    planoAulaService.cadastrarPlano.mockReturnValue(of({
      id: 95,
      titulo: 'Plano adaptado pela IA',
      statusPublicacao: 'PENDENTE_MODERACAO'
    }));

    component.planoBase = planoBase;
    component.erroContexto = '';
    component.fluxoIniciado = true;
    component.serie = '7º ano';
    component.duracaoOriginal = '45 minutos';
    component.minutosDuracao = 50;
    component.quantidadeAulas = 2;
    component.tipoAtividade = 'Desplugada';
    component.componentesCurriculares = 'Computação';
    component.habilidadeFoco = 'EF07CO01';
    component.materiaisDisponiveis = 'Papel e lápis';
    component.descricaoMetodologia = 'Estações rotativas com desafios desplugados em grupos de quatro estudantes.';
    component.descricaoCriteriosAvaliacao = 'Rubrica formativa avaliando sequência lógica, depuração e colaboração.';
    component.observacoes = 'Incluir fechamento oral coletivo';
    component.habilidades = [
      {
        id: 9,
        codigo: 'EF07CO01',
        descricao: 'Criar estratégias',
        eixoComputacao: 'PENSAMENTO_COMPUTACIONAL',
        componenteCurricular: 'Computação'
      }
    ];

    const navigateSpy = vi
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);

    component.gerarPlanoAula();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(planoAulaService.adaptarPlano).toHaveBeenCalledWith(41, expect.objectContaining({
      materiaisDisponiveis: 'Papel e lápis',
      perfilTurma: '',
      habilidadeFoco: 'EF07CO01',
      observacoesInstrucoes: expect.stringContaining('Estações rotativas com desafios desplugados')
    }));
    const payloadAdaptar = planoAulaService.adaptarPlano.mock.calls[0][1] as Record<string, unknown>;
    expect(Object.keys(payloadAdaptar).sort()).toEqual([
      'habilidadeFoco',
      'materiaisDisponiveis',
      'observacoesInstrucoes',
      'perfilTurma'
    ]);
    expect(String(payloadAdaptar['observacoesInstrucoes'])).toContain(
      'Rubrica formativa avaliando sequência lógica, depuração e colaboração.'
    );
    expect(String(payloadAdaptar['observacoesInstrucoes'])).toContain(
      'Incluir fechamento oral coletivo'
    );
    expect(planoAulaService.cadastrarPlano).toHaveBeenCalledWith(expect.objectContaining({
      titulo: 'Plano adaptado pela IA',
      resumo: 'Resumo adaptado',
      metodologia: 'Passos da metodologia adaptada',
      habilidadesPlano: [{ habilidade: { id: 9 } }],
      planoOrigem: { id: 41 },
      isGeradoIA: true,
      isDerivado: true
    }));
    expect(navigateSpy).toHaveBeenCalledWith(
      ['/plano-ia', 95],
      expect.objectContaining({
        state: {
          planoAdaptado: expect.objectContaining({
            id: 95,
            status: 'PENDENTE_MODERACAO',
            title: 'Plano adaptado pela IA',
            origin: expect.objectContaining({ id: 41 })
          })
        }
      })
    );
    expect(component.carregando).toBe(false);
    expect(component.erroRequisicao).toBe('');
  });

  it('reuses a new persisted ID returned directly by /adaptar without duplicating via POST /plano-aula', async () => {
    const planoBase = criarPlanoBase();
    const respostaPersistida: AdaptacaoPlanoResponse = {
      id: 88,
      titulo: 'Plano adaptado direto',
      resumo: 'Resumo adaptado',
      tipoAtividade: 'ATIVIDADE_DESPLUGADA',
      etapaEnsino: 'FUNDAMENTAL_FINAIS',
      anosIndicados: '7º ano',
      duracao: '50 minutos',
      statusPublicacao: 'PUBLICADO',
      componentesCurriculares: 'Computação',
      materiaisNecessarios: 'Cartões',
      metodologia: 'Metodologia',
      criteriosAvaliacao: 'Critérios'
    };

    planoAulaService.adaptarPlano.mockReturnValue(of(respostaPersistida));
    const navigateSpy = vi
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);

    component.planoBase = planoBase;
    component.erroContexto = '';
    component.fluxoIniciado = true;
    component.serie = '7º ano';
    component.habilidadeFoco = 'EF07CO01';

    component.gerarPlanoAula();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(planoAulaService.cadastrarPlano).not.toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/plano-ia', 88], expect.any(Object));
    expect(component.carregando).toBe(false);
  });

  it('blocks navigation when the backend returns the same ID as the original plan or fails persistence', () => {
    const planoBase = criarPlanoBase();
    const previaIA: AdaptacaoPlanoResponse = {
      id: null,
      titulo: 'Plano adaptado',
      resumo: 'Resumo adaptado',
      tipoAtividade: 'ATIVIDADE_DESPLUGADA',
      etapaEnsino: 'FUNDAMENTAL_FINAIS',
      anosIndicados: '7º ano',
      duracao: '50 minutos',
      statusPublicacao: 'PENDENTE_MODERACAO',
      componentesCurriculares: 'Computação',
      materiaisNecessarios: 'Cartões',
      metodologia: 'Metodologia',
      criteriosAvaliacao: 'Critérios'
    };
    const navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigate');

    component.planoBase = planoBase;
    component.erroContexto = '';
    component.fluxoIniciado = true;
    component.serie = '7º ano';
    component.habilidadeFoco = 'EF06CO01';

    // Caso 1: /adaptar retorna mesmo ID do plano original
    planoAulaService.adaptarPlano.mockReturnValue(of({ ...previaIA, id: 41 }));
    component.gerarPlanoAula();
    expect(component.carregando).toBe(false);
    expect(component.erroRequisicao).toContain('mesmo ID do plano original');
    expect(navigateSpy).not.toHaveBeenCalled();

    // Caso 2: POST /plano-aula devolve ID inválido
    planoAulaService.adaptarPlano.mockReturnValue(of(previaIA));
    planoAulaService.cadastrarPlano.mockReturnValue(of({
      id: null as unknown as number,
      titulo: 'Plano adaptado',
      statusPublicacao: 'PENDENTE_MODERACAO'
    }));
    component.gerarPlanoAula();
    expect(component.carregando).toBe(false);
    expect(component.erroRequisicao).toContain('novo ID persistido');
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('stops loading and shows timeout message when adaptation times out', () => {
    const timeoutErr = new Error('Timeout');
    timeoutErr.name = 'TimeoutError';
    planoAulaService.adaptarPlano.mockReturnValue(throwError(() => timeoutErr));

    component.planoBase = criarPlanoBase();
    component.erroContexto = '';
    component.fluxoIniciado = true;
    component.serie = '6º ano';
    component.habilidadeFoco = 'EF06CO01';

    component.gerarPlanoAula();

    expect(component.carregando).toBe(false);
    expect(component.erroRequisicao).toContain('demorou para responder');
  });

  it('reuses the already persisted ID on retry if navigation fails after POST /plano-aula, without duplicating', async () => {
    const planoBase = criarPlanoBase();
    const previaIA: AdaptacaoPlanoResponse = {
      id: null,
      titulo: 'Plano adaptado sem duplicar',
      resumo: 'Resumo adaptado',
      tipoAtividade: 'ATIVIDADE_DESPLUGADA',
      etapaEnsino: 'FUNDAMENTAL_FINAIS',
      anosIndicados: '7º ano',
      duracao: '50 minutos',
      statusPublicacao: 'PENDENTE_MODERACAO',
      componentesCurriculares: 'Computação',
      materiaisNecessarios: 'Cartões',
      metodologia: 'Metodologia adaptada',
      criteriosAvaliacao: 'Rubrica'
    };

    planoAulaService.adaptarPlano.mockReturnValue(of(previaIA));
    planoAulaService.cadastrarPlano.mockReturnValue(of({
      id: '210008' as unknown as number,
      titulo: 'Plano adaptado sem duplicar',
      statusPublicacao: 'PENDENTE_MODERACAO'
    }));

    const navigateSpy = vi
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);

    component.planoBase = planoBase;
    component.erroContexto = '';
    component.fluxoIniciado = true;
    component.serie = '7º ano';
    component.habilidadeFoco = 'EF06CO01';

    component.gerarPlanoAula();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(planoAulaService.adaptarPlano).toHaveBeenCalledTimes(1);
    expect(planoAulaService.cadastrarPlano).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledTimes(1);
    expect(component.carregando).toBe(false);
    expect(component.erroRequisicao).toContain('ID #210008');

    // Segunda tentativa apenas reabre o plano já salvo, sem novo POST
    component.gerarPlanoAula();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(planoAulaService.adaptarPlano).toHaveBeenCalledTimes(1);
    expect(planoAulaService.cadastrarPlano).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledTimes(2);
    expect(navigateSpy).toHaveBeenLastCalledWith(['/plano-ia', 210008], expect.any(Object));
    expect(component.carregando).toBe(false);
  });

  it('replaces Perfil da turma and Orientações do professor with methodology and assessment description textareas and preserves them on fallback', async () => {
    const planoBase = criarPlanoBase();
    component.planoBase = planoBase;
    component.erroContexto = '';
    component.serie = '7º ano';
    component.habilidadeFoco = 'EF06CO01';
    component.iniciarAdaptacao();
    fixture.componentRef.changeDetectorRef.detectChanges();

    const hostEl = fixture.nativeElement as HTMLElement;
    const html = hostEl.innerHTML;
    expect(html).not.toContain('Perfil da turma');
    expect(html).not.toContain('Orientações e instruções do professor');
    expect(html).toContain('Descrição da metodologia');
    expect(html).toContain('Descreva a metodologia que será utilizada para desenvolver a aula...');
    expect(html).toContain('Descrição dos critérios de avaliação');
    expect(html).toContain('Descreva os critérios e instrumentos que serão utilizados para avaliar a aprendizagem...');
    expect(html).toContain('Observações');
    expect(hostEl.querySelector('.adaptation-field-grid--single .bncc-select')).not.toBeNull();
    expect(component.selectPopoverOptions).toEqual({
      cssClass: 'desplugai-select-popover',
      reference: 'trigger',
      size: 'cover',
      side: 'bottom',
      alignment: 'start'
    });

    component.descricaoMetodologia = 'Metodologia personalizada pelo professor no Chat-IA.';
    component.descricaoCriteriosAvaliacao = 'Avaliação prática com rubrica e autoavaliação.';
    planoAulaService.adaptarPlano.mockReturnValue(of({
      id: null,
      titulo: 'Plano adaptado com fallback',
      resumo: 'Resumo adaptado',
      tipoAtividade: 'ATIVIDADE_DESPLUGADA',
      etapaEnsino: 'FUNDAMENTAL_FINAIS',
      anosIndicados: '7º ano',
      duracao: '50 minutos',
      statusPublicacao: 'PENDENTE_MODERACAO',
      componentesCurriculares: 'Computação',
      materiaisNecessarios: 'Cartões',
      metodologia: '',
      criteriosAvaliacao: ''
    } as AdaptacaoPlanoResponse));
    planoAulaService.cadastrarPlano.mockReturnValue(of({
      id: 301,
      titulo: 'Plano adaptado com fallback',
      statusPublicacao: 'PENDENTE_MODERACAO'
    }));

    const navigateSpy = vi
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);

    component.gerarPlanoAula();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(planoAulaService.cadastrarPlano).toHaveBeenCalledWith(expect.objectContaining({
      metodologia: 'Metodologia personalizada pelo professor no Chat-IA.',
      criteriosAvaliacao: 'Avaliação prática com rubrica e autoavaliação.'
    }));
    expect(navigateSpy).toHaveBeenCalledWith(
      ['/plano-ia', 301],
      expect.objectContaining({
        state: {
          planoAdaptado: expect.objectContaining({
            id: 301,
            methodology: 'Metodologia personalizada pelo professor no Chat-IA.',
            assessment: 'Avaliação prática com rubrica e autoavaliação.'
          })
        }
      })
    );
  });
});

describe('ChatIaPage -> PlanoIaPage real routing integration', () => {
  it('navigates cleanly via AppRoutingModule, IonicRouteStrategy, NavController and authGuard after POST /plano-aula and loads PlanoIaPage by :id', async () => {
    const { Component } = await import('@angular/core');
    const { RouteReuseStrategy } = await import('@angular/router');
    const { IonicModule, IonicRouteStrategy } = await import('@ionic/angular/lazy');
    const { AppRoutingModule } = await import('../app-routing.module');
    const { AuthService } = await import('../security/auth.service');
    const { AppDialogService } = await import('../shared/app-dialog/app-dialog.service');

    @Component({
      standalone: false,
      template: '<ion-app><ion-router-outlet></ion-router-outlet></ion-app>'
    })
    class TestHostComponent {}

    const planoBase: PlanoAula = {
      id: 120001,
      titulo: 'Titulo',
      resumo: 'Titulo',
      imagemCapa: '',
      status: 'Pendente de moderação',
      etapaEnsino: 'Anos Finais',
      anosIndicados: '33',
      duracao: '33',
      eixoBNCC: 'Pensamento Computacional',
      tipoAtividade: 'Digital',
      componentesCurriculares: 'Computação',
      materiaisNecessarios: 'Papel',
      metodologia: 'Metodologia base',
      criteriosAvaliacao: 'Critérios base',
      autor: { id: 30001, nome: 'Lairson', email: 'autor@example.com' },
      quantidadeFavoritos: 0,
      quantidadeAdaptacoes: 0,
      isGeradoIA: false,
      habilidadesBncc: [{
        id: 1,
        codigo: 'EF01CO01',
        descricao: 'Organizar objetos',
        eixoComputacao: 'Pensamento Computacional'
      }]
    };

    const planoAdaptadoPersistido: PlanoAula = {
      ...planoBase,
      id: 210007,
      resumo: 'Plano adaptado persistido',
      anosIndicados: '3º ano',
      duracao: '45 minutos e 9 aulas',
      isGeradoIA: true,
      isDerivado: true,
      planoOrigem: { id: 120001, titulo: 'Titulo' }
    };

    const mockPlanoService = {
      getHabilidades: vi.fn(() => of([{
        id: 1,
        codigo: 'EF01CO01',
        descricao: 'Organizar objetos',
        eixoComputacao: 'PENSAMENTO_COMPUTACIONAL',
        componenteCurricular: 'Computação'
      }])),
      getPlanoPorId: vi.fn((id: number) => of(id === 210007 ? planoAdaptadoPersistido : planoBase)),
      adaptarPlano: vi.fn(() => of({
        id: null,
        titulo: 'Titulo',
        resumo: 'Plano adaptado persistido',
        tipoAtividade: 'ATIVIDADE_DESPLUGADA',
        etapaEnsino: 'FUNDAMENTAL_INICIAIS',
        anosIndicados: '3º ano',
        duracao: '45 minutos e 9 aulas',
        statusPublicacao: 'PENDENTE_MODERACAO',
        componentesCurriculares: 'Computação',
        materiaisNecessarios: 'Papel',
        metodologia: 'Metodologia adaptada',
        criteriosAvaliacao: 'Critérios adaptados',
        habilidadesPlano: [{
          habilidade: {
            id: 1,
            codigo: 'EF01CO01',
            descricao: 'Organizar objetos',
            eixoComputacao: 'PENSAMENTO_COMPUTACIONAL',
            componenteCurricular: 'Computação'
          }
        }],
        isGeradoIA: true,
        isDerivado: true
      } as AdaptacaoPlanoResponse)),
      cadastrarPlano: vi.fn(() => of({
        id: 210007,
        titulo: 'Titulo',
        statusPublicacao: 'PENDENTE_MODERACAO'
      })),
      atualizarPlano: vi.fn(),
      getPlanDownloadUrl: vi.fn(),
      consumirPlanoBaseAdaptacao: vi.fn(() => null)
    };

    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      declarations: [TestHostComponent],
      imports: [IonicModule.forRoot(), AppRoutingModule],
      providers: [
        { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
        { provide: PlanoAulaService, useValue: mockPlanoService },
        {
          provide: AuthService,
          useValue: {
            obterTokenValido: () => 'jwt-valido-teste',
            sessaoAtual: () => ({ usuarioId: 60001, nome: 'Professora', email: 'p@test.com', token: 'jwt-valido-teste', perfil: 'ROLE_PROFESSOR', dataExpiracao: '' })
          }
        },
        { provide: AppDialogService, useValue: { alert: vi.fn(async () => undefined) } }
      ]
    }).compileComponents();

    const hostFixture = TestBed.createComponent(TestHostComponent);
    hostFixture.detectChanges();

    const router = TestBed.inject(Router);
    const abriuChat = await router.navigate(['/chat-ia', 120001]);
    hostFixture.detectChanges();
    expect(abriuChat).toBe(true);
    expect(router.url).toBe('/chat-ia/120001');

    const chatDebug = hostFixture.debugElement.children[0]?.query((el) => el.componentInstance instanceof ChatIaPage);
    expect(chatDebug).toBeTruthy();
    const chatInstance = chatDebug!.componentInstance as ChatIaPage;
    chatInstance.fluxoIniciado = true;
    chatInstance.serie = '3º ano';
    chatInstance.habilidadeFoco = 'EF01CO01';

    const realNavigate = router.navigate.bind(router);
    let navPromise: Promise<boolean> | undefined;
    vi.spyOn(router, 'navigate').mockImplementation((...args) => {
      navPromise = realNavigate(...args);
      return navPromise;
    });

    chatInstance.gerarPlanoAula();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(navPromise).toBeDefined();
    expect(await navPromise).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 20));
    hostFixture.detectChanges();

    expect(mockPlanoService.cadastrarPlano).toHaveBeenCalledTimes(1);
    expect(router.url).toBe('/plano-ia/210007');
    expect(mockPlanoService.getPlanoPorId).toHaveBeenCalledWith(210007);
    expect(hostFixture.nativeElement.querySelector('app-plano-ia')).not.toBeNull();
    expect(chatInstance.carregando).toBe(false);
    expect(chatInstance.erroRequisicao).toBe('');
  }, 15000);
});
