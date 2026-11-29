import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { environment } from '../../environments/environment';
import { LessonPlanService } from './lesson-plan';

describe('LessonPlanService', () => {
  let service: LessonPlanService;
  let httpTestingController: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(LessonPlanService);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('requests the PDF download URL with an extended timeout', () => {
    service.getPlanDownloadUrl(42).subscribe();

    const request = httpTestingController.expectOne(
      `${environment.apiUrl.replace(/\/+$/, '')}/plano-aula/42/download`
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.timeout).toBe(120_000);
    request.flush({ idPlano: 42, urlDownload: 'https://storage.example/plan.pdf' });
  });
});
