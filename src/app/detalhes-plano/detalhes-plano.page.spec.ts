import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService, SessaoSalva } from '../security/auth.service';
import { AppDialogService } from '../shared/app-dialog/app-dialog.service';
import { PlanoAulaService } from '../services/plano-aula.service';
import { DetalhesPlanoPage } from './detalhes-plano.page';

describe('DetalhesPlanoPage', () => {
  let component: DetalhesPlanoPage;
  const routeParamMap = convertToParamMap({ id: '42' });
  const sessionState = signal<SessaoSalva | null>(null);
  const authService = {
    sessaoAtual: sessionState.asReadonly(),
    obterTokenValido: vi.fn(() => sessionState()?.token ?? null)
  };
  const appDialog = { alert: vi.fn(async () => undefined) };
  const downloadService = {
    getPlanoPorId: vi.fn(() => of(null)),
    getFeedbacksPorPlano: vi.fn(() => of([])),
    getPlanDownloadUrl: vi.fn(() => of({
      idPlano: 42,
      urlDownload: 'https://storage.example/plan.pdf'
    })),
    excluirFeedback: vi.fn(),
    getAutorIniciais: vi.fn()
  };

  beforeEach(() => {
    vi.clearAllMocks();
    sessionState.set({
      usuarioId: 7,
      nome: 'Professora de teste',
      email: 'professora@example.com',
      token: 'valid-token',
      perfil: 'ROLE_PROFESSOR',
      dataExpiracao: '2099-01-01T00:00:00Z'
    });
    downloadService.getPlanDownloadUrl.mockReturnValue(of({
      idPlano: 42,
      urlDownload: 'https://storage.example/plan.pdf'
    }));

    TestBed.configureTestingModule({
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(routeParamMap),
            snapshot: { paramMap: routeParamMap }
          }
        },
        { provide: PlanoAulaService, useValue: downloadService },
        { provide: AuthService, useValue: authService },
        { provide: AppDialogService, useValue: appDialog }
      ]
    });

    component = TestBed.runInInjectionContext(() => new DetalhesPlanoPage());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses the route plan ID for the download button', () => {
    expect(component.planIdForDownload).toBe(42);
  });

  it('only allows professors to download a plan', () => {
    sessionState.update(session => session && { ...session, perfil: 'ROLE_ADMIN' });

    component.downloadPlan(42);

    expect(component.professorLogado()).toBe(false);
    expect(downloadService.getPlanDownloadUrl).not.toHaveBeenCalled();
    expect(appDialog.alert).toHaveBeenCalledWith(
      'Somente professores logados podem baixar o plano de aula.',
      'Acesso restrito'
    );
  });

  it('does not allow anonymous users to download a plan', () => {
    sessionState.set(null);

    component.downloadPlan(42);

    expect(component.professorLogado()).toBe(false);
    expect(downloadService.getPlanDownloadUrl).not.toHaveBeenCalled();
  });

  it('allows a professor pending approval to download a plan', () => {
    sessionState.update(session => session && { ...session, perfil: 'ROLE_PROFESSOR_PENDING' });

    expect(component.professorLogado()).toBe(true);
  });

  it('marks the PDF as generated after receiving the download URL', () => {
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    component.downloadPlan(42);

    expect(downloadService.getPlanDownloadUrl).toHaveBeenCalledWith(42);
    expect(component.isPdfGeneratedFor(42)).toBe(true);
    expect(component.isPdfGeneratedFor(43)).toBe(false);
    expect(component.isDownloading()).toBe(false);
  });

  it('does not mark a PDF generated when the API returns another plan ID', () => {
    downloadService.getPlanDownloadUrl.mockReturnValue(of({
      idPlano: 99,
      urlDownload: 'https://storage.example/plan.pdf'
    }));

    component.downloadPlan(42);

    expect(component.isPdfGeneratedFor(42)).toBe(false);
    expect(component.downloadError()).toBe('A API retornou um PDF de outro plano.');
  });
});
