import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../environments/environment';
import { AuthService } from '../security/auth.service';
import { PlanoAulaRequest, PlanoAulaService } from './plano-aula.service';

describe('PlanoAulaService', () => {
  let service: PlanoAulaService;
  let httpTestingController: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: { sessaoAtual: () => ({ usuarioId: 41 }) }
        }
      ]
    });

    service = TestBed.inject(PlanoAulaService);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it('requests a plan download URL with an extended timeout', () => {
    service.getPlanDownloadUrl(42).subscribe((response) => {
      expect(response.idPlano).toBe(42);
      expect(response.urlDownload).toBe('https://storage.example/plan.pdf');
    });

    const request = httpTestingController.expectOne(
      `${environment.apiUrl}/plano-aula/42/download`
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.timeout).toBe(120_000);
    request.flush({ idPlano: 42, urlDownload: 'https://storage.example/plan.pdf' });
  });

  it('posts a new adapted plan with authenticated author and planoOrigem', () => {
    const request: PlanoAulaRequest = {
      titulo: 'Plano adaptado',
      resumo: 'Resumo adaptado',
      tipoAtividade: 'ATIVIDADE_DESPLUGADA',
      etapaEnsino: 'ENSINO_MEDIO',
      anosIndicados: '1º ano do Ensino Médio',
      duracao: '100 minutos',
      componentesCurriculares: 'Computação',
      materiaisNecessarios: 'Cartões e papel',
      metodologia: 'Etapas práticas',
      criteriosAvaliacao: 'Avaliação formativa',
      imagemCapa: '',
      habilidadesPlano: [{ habilidade: { id: 8 } }],
      planoOrigem: { id: 12 },
      isGeradoIA: true,
      isDerivado: true
    };

    service.cadastrarPlano(request).subscribe((response) => {
      expect(response.id).toBe(77);
      expect(response.statusPublicacao).toBe('PENDENTE_MODERACAO');
    });

    const req = httpTestingController.expectOne(`${environment.apiUrl}/plano-aula`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toMatchObject({
      titulo: 'Plano adaptado',
      autor: { id: 41 },
      planoOrigem: { id: 12 },
      habilidadesPlano: [{ habilidade: { id: 8 } }],
      isGeradoIA: true,
      isDerivado: true
    });
    req.flush({ id: 77, titulo: 'Plano adaptado', statusPublicacao: 'PENDENTE_MODERACAO' });
  });

  it('updates an existing adapted plan via PUT keeping the same ID and authenticated author', () => {
    const request: PlanoAulaRequest = {
      titulo: 'Plano adaptado editado',
      resumo: 'Resumo editado',
      tipoAtividade: 'ATIVIDADE_DESPLUGADA',
      etapaEnsino: 'ENSINO_MEDIO',
      anosIndicados: '1º ano do Ensino Médio',
      duracao: '100 minutos',
      componentesCurriculares: 'Computação',
      materiaisNecessarios: 'Cartões',
      metodologia: 'Metodologia revisada',
      criteriosAvaliacao: 'Rubrica revisada',
      imagemCapa: '',
      habilidadesPlano: [{ habilidade: { id: 8 } }],
      planoOrigem: { id: 12 },
      isGeradoIA: true,
      isDerivado: true
    };

    service.atualizarPlano(77, request).subscribe((response) => {
      expect(response.id).toBe(77);
      expect(response.statusPublicacao).toBe('PENDENTE_MODERACAO');
    });

    const req = httpTestingController.expectOne(`${environment.apiUrl}/plano-aula/77`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toMatchObject({
      titulo: 'Plano adaptado editado',
      autor: { id: 41 },
      planoOrigem: { id: 12 },
      isGeradoIA: true,
      isDerivado: true
    });
    req.flush({ id: 77, titulo: 'Plano adaptado editado', statusPublicacao: 'PENDENTE_MODERACAO' });
  });

  it('posts adaptation context to the base plan endpoint', () => {
    service.adaptarPlano(12, {
      materiaisDisponiveis: 'Papel e caneta',
      perfilTurma: 'Turma colaborativa',
      habilidadeFoco: 'EF06CO01',
      observacoesInstrucoes: 'Adaptar para atividade desplugada'
    }).subscribe((response) => {
      expect(response.id).toBeNull();
      expect(response.titulo).toBe('Prévia IA');
    });

    const req = httpTestingController.expectOne(`${environment.apiUrl}/plano-aula/12/adaptar`);
    expect(req.request.method).toBe('POST');
    req.flush({
      id: null,
      titulo: 'Prévia IA',
      resumo: 'Resumo IA',
      tipoAtividade: 'ATIVIDADE_DESPLUGADA',
      etapaEnsino: 'FUNDAMENTAL_FINAIS',
      anosIndicados: '6º ano',
      duracao: '50 minutos',
      statusPublicacao: 'PENDENTE_MODERACAO',
      componentesCurriculares: 'Computação',
      materiaisNecessarios: 'Papel',
      metodologia: 'Metodologia IA',
      criteriosAvaliacao: 'Critérios IA'
    });
  });

  it('loads a persisted plan by ID with all editable fields mapped', () => {
    service.getPlanoPorId(77).subscribe((plano) => {
      expect(plano.id).toBe(77);
      expect(plano.anosIndicados).toBe('7º ano');
      expect(plano.duracao).toBe('60 minutos');
      expect(plano.metodologia).toBe('Metodologia salva');
      expect(plano.materiaisNecessarios).toBe('Papel\nCaneta');
      expect(plano.criteriosAvaliacao).toBe('Rubrica formativa');
      expect(plano.planoOrigem).toEqual({ id: 12, titulo: 'Plano original' });
    });

    const req = httpTestingController.expectOne(`${environment.apiUrl}/plano-aula/77`);
    expect(req.request.method).toBe('GET');
    req.flush({
      id: 77,
      titulo: 'Plano adaptado salvo',
      resumo: 'Resumo salvo',
      tipoAtividade: 'ATIVIDADE_DESPLUGADA',
      etapaEnsino: 'FUNDAMENTAL_FINAIS',
      anosIndicados: '7º ano',
      duracao: '60 minutos',
      statusPublicacao: 'PENDENTE_MODERACAO',
      componentesCurriculares: 'Computação',
      materiaisNecessarios: 'Papel\nCaneta',
      metodologia: 'Metodologia salva',
      criteriosAvaliacao: 'Rubrica formativa',
      isGeradoIA: true,
      isDerivado: true,
      planoOrigem: { id: 12, titulo: 'Plano original' },
      habilidadesPlano: [{
        habilidade: {
          id: 8,
          codigo: 'EF07CO01',
          descricao: 'Criar estratégias',
          eixoComputacao: 'PENSAMENTO_COMPUTACIONAL',
          componenteCurricular: 'Computação'
        }
      }]
    });
  });
});
