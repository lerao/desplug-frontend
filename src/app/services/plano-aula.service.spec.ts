import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { AuthService } from '../security/auth.service';
import { PlanoAulaService } from './plano-aula.service';

describe('PlanoAulaService', () => {
  let service: PlanoAulaService;
  let httpTestingController: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { sessaoAtual: () => null } }
      ]
    });

    service = TestBed.inject(PlanoAulaService);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it('requests a plan download URL with an extended timeout', () => {
    service.getPlanDownloadUrl(42).subscribe();

    const request = httpTestingController.expectOne(
      `${environment.apiUrl}/plano-aula/42/download`
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.timeout).toBe(120_000);
    request.flush({ idPlano: 42, urlDownload: 'https://storage.example/plan.pdf' });
  });
});
