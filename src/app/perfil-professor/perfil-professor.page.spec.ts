import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PerfilDados } from '../models/perfil.model';
import { PerfilService } from '../services/perfil.service';
import { AuthService } from '../security/auth.service';
import { PlanoAula, PlanoAulaDownloadResponse, PlanoAulaService } from '../services/plano-aula.service';
import { PerfilProfessorPageModule } from './perfil-professor.module';
import { PerfilProfessorPage } from './perfil-professor.page';

describe('PerfilProfessorPage', () => {
  let component: PerfilProfessorPage;
  let fixture: ComponentFixture<PerfilProfessorPage>;

  const mockPerfil: PerfilDados = {
    id: 1,
    name: 'Natália Firmino',
    email: 'natalia@email.com.br',
    photo: 'http://foto.jpg',
    role: 'professor',
    secretaria: 'Secretaria Municipal de Educação',
    cidade: 'Afogados da Ingazeira',
    estado: 'PE',
    uf: 'PE',
    statusHomologacao: 'APROVADO',
    statusVinculo: 'VINCULADO',
    dataRegistro: '2026-02-08T12:00:00Z',
    dataHomologacao: '2026-02-10T14:00:00Z',
  };

  const mockPlanoAdaptado: PlanoAula = {
    id: 77,
    titulo: 'Plano adaptado salvo no perfil',
    resumo: 'Resumo do plano adaptado',
    imagemCapa: '/assets/image/logo.png',
    status: 'Pendente de moderação',
    etapaEnsino: 'Anos Finais',
    anosIndicados: '6º ano',
    duracao: '50 minutos',
    eixoBNCC: 'Pensamento Computacional',
    tipoAtividade: 'Desplugada',
    componentesCurriculares: 'Computação',
    materiaisNecessarios: 'Papel',
    metodologia: 'Metodologia prática',
    criteriosAvaliacao: 'Rubrica formativa',
    autor: { id: 1, nome: 'Natália Firmino', email: 'natalia@email.com.br' },
    quantidadeFavoritos: 0,
    quantidadeAdaptacoes: 0,
    isGeradoIA: true,
    isDerivado: true,
    dataCriacao: '2026-12-01T12:00:00Z',
  };

  const perfilServiceMock = {
    getPerfil: () => of(mockPerfil),
    atualizarPerfil: () => of(mockPerfil),
    atualizarSenha: () => of(undefined),
  };

  const authServiceMock = {
    sessaoAtual: () => ({
      usuarioId: 1,
      nome: 'Natália Firmino',
      email: 'natalia@email.com.br',
      token: 'jwt-token',
      perfil: 'ROLE_PROFESSOR',
      dataExpiracao: '2026-12-31',
    }),
    atualizarPerfilLocal: () => {},
  };

  const planoAulaServiceMock = {
    getPlanosPorAutor: vi.fn(() => of({
      content: [mockPlanoAdaptado],
      totalPages: 1,
      totalElements: 1,
      size: 50,
      number: 0,
      first: true,
      last: true,
      empty: false,
    })),
    getPlanDownloadUrl: vi.fn(() => of({
      idPlano: 77,
      urlDownload: 'https://storage.example/documentos/plano-77.pdf',
    })),
  };

  beforeEach(async () => {
    planoAulaServiceMock.getPlanosPorAutor.mockClear();
    planoAulaServiceMock.getPlanDownloadUrl.mockClear();
    planoAulaServiceMock.getPlanosPorAutor.mockReturnValue(of({
      content: [mockPlanoAdaptado],
      totalPages: 1,
      totalElements: 1,
      size: 50,
      number: 0,
      first: true,
      last: true,
      empty: false,
    }));
    planoAulaServiceMock.getPlanDownloadUrl.mockReturnValue(of({
      idPlano: 77,
      urlDownload: 'https://storage.example/documentos/plano-77.pdf',
    }));

    await TestBed.configureTestingModule({
      imports: [PerfilProfessorPageModule, RouterModule.forRoot([])],
      providers: [
        { provide: PerfilService, useValue: perfilServiceMock },
        { provide: AuthService, useValue: authServiceMock },
        { provide: PlanoAulaService, useValue: planoAulaServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PerfilProfessorPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('deve criar o componente', () => {
    expect(component).toBeTruthy();
  });

  it('deve carregar dados de perfil do professor', () => {
    expect(component.nome()).toBe('Natália Firmino');
    expect(component.email()).toBe('natalia@email.com.br');
    expect(component.secretaria()).toBe('Secretaria Municipal de Educação');
    expect(component.cidade()).toBe('Afogados da Ingazeira');
    expect(component.uf()).toBe('PE');
    expect(component.statusHomologacao()).toBe('APROVADO');
    expect(component.statusVinculo()).toBe('VINCULADO');
  });

  it('deve formatar data corretamente', () => {
    expect(component.formatarData('2026-02-08T12:00:00Z')).toBe('08/02/2026');
    expect(component.formatarData(null)).toBe('—');
  });

  it('deve gerar iniciais do professor', () => {
    expect(component.previsualizarIniciais()).toBe('NF');
  });

<<<<<<< HEAD
  it('deve listar os planos do professor com status real e link para detalhes', () => {
    expect(planoAulaServiceMock.getPlanosPorAutor).toHaveBeenCalledWith(1, 0, 50);
    expect(component.planos().length).toBe(1);
    expect(component.planos()[0].id).toBe(77);
    expect(component.planos()[0].status).toBe('Pendente de moderação');

    const html = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(html).toContain('Meus planos de aula');
    expect(html).toContain('Plano adaptado salvo no perfil');
    expect(html).toContain('Pendente de moderação');
    expect(html).toContain('Ver detalhes');
    expect(html).toContain('Baixar PDF');
  });

  it('deve recarregar os planos do professor ao entrar novamente na tela (ionViewWillEnter)', () => {
    planoAulaServiceMock.getPlanosPorAutor.mockClear();

    component.ionViewWillEnter();

    expect(planoAulaServiceMock.getPlanosPorAutor).toHaveBeenCalledWith(1, 0, 50);
  });

  it('deve reutilizar PlanoAulaService.getPlanDownloadUrl para baixar PDF pelo perfil sem duplicar requisições', () => {
    const subject = new Subject<PlanoAulaDownloadResponse>();
    planoAulaServiceMock.getPlanDownloadUrl.mockReturnValueOnce(subject);
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    component.baixarPlanoPdf(77);
    component.baixarPlanoPdf(77);

    expect(planoAulaServiceMock.getPlanDownloadUrl).toHaveBeenCalledTimes(1);
    expect(planoAulaServiceMock.getPlanDownloadUrl).toHaveBeenCalledWith(77);
    expect(component.baixandoPdfId()).toBe(77);

    subject.next({
      idPlano: 77,
      urlDownload: 'https://storage.example/documentos/plano-77.pdf',
    });
    subject.complete();

    expect(component.baixandoPdfId()).toBeNull();
    expect(component.pdfGeradoId()).toBe(77);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    clickSpy.mockRestore();
  });

  it('deve tratar timeout no download de PDF pelo perfil sem marcar sucesso', () => {
    const timeoutErr = new Error('Timeout');
    timeoutErr.name = 'TimeoutError';
    planoAulaServiceMock.getPlanDownloadUrl.mockReturnValueOnce(throwError(() => timeoutErr));

    component.baixarPlanoPdf(77);

    expect(component.baixandoPdfId()).toBeNull();
    expect(component.pdfGeradoId()).toBeNull();
    expect(component.erroDownloadPorPlano()[77]).toContain('tempo limite');
=======
  it('deve exibir somente as iniciais no avatar', () => {
    const avatar = fixture.nativeElement.querySelector('.avatar');

    expect(avatar.textContent.trim()).toBe('NF');
    expect(avatar.querySelector('img')).toBeNull();
  });

  it('não deve exibir notificações no cabeçalho', () => {
    expect(fixture.nativeElement.querySelector('[name="notifications-outline"]')).toBeNull();
>>>>>>> feat/upload_imagem
  });
});
