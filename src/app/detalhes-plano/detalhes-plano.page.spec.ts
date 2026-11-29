import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../security/auth.service';
import { AppDialogService } from '../shared/app-dialog/app-dialog.service';
import { PlanoAulaService } from '../services/plano-aula.service';
import { DetalhesPlanoPage } from './detalhes-plano.page';

describe('DetalhesPlanoPage', () => {
  let component: DetalhesPlanoPage;
  const routeParamMap = convertToParamMap({ id: '42' });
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
        { provide: AuthService, useValue: { sessaoAtual: () => null } },
        { provide: AppDialogService, useValue: {} }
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
