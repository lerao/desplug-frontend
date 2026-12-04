import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, convertToParamMap } from "@angular/router";
import { RouterTestingModule } from "@angular/router/testing";
import { IonicModule } from "@ionic/angular/lazy";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { of, Subject, throwError } from "rxjs";
import { AppDialogService } from "../shared/app-dialog/app-dialog.service";
import {
  PlanoAula,
  PlanoAulaDownloadResponse,
  PlanoAulaResponse,
  PlanoAulaService,
} from "../services/plano-aula.service";
import { PlanoIaPage } from "./plano-ia.page";

describe("PlanoIaPage", () => {
  let component: PlanoIaPage;
  let fixture: ComponentFixture<PlanoIaPage>;
  let router: Router;
  let navigateSpy: ReturnType<typeof vi.spyOn>;
  const dialog = {
    alert: vi.fn(async () => undefined),
    confirm: vi.fn<() => Promise<{ role?: string }>>(async () => ({ role: "confirm" })),
  };
  const habilidade = {
    id: 8,
    codigo: "EF06CO01",
    descricao: "Classificar informações em coleções",
    eixoComputacao: "PENSAMENTO_COMPUTACIONAL",
    componenteCurricular: "Computação",
  };
  const planoPersistidoApi: PlanoAula = {
    id: 77,
    titulo: "Plano adaptado salvo no banco",
    resumo: "Resumo persistido",
    imagemCapa: "/assets/image/logo.png",
    status: "Pendente de moderação",
    etapaEnsino: "Ensino Médio",
    anosIndicados: "3º ano do Ensino Médio",
    duracao: "120 minutos",
    eixoBNCC: "Pensamento Computacional",
    tipoAtividade: "Desplugada",
    componentesCurriculares: "Computação, Matemática",
    materiaisNecessarios: "Papel\nCartões",
    metodologia: "Metodologia persistida",
    criteriosAvaliacao: "Avaliação formativa",
    autor: { id: 5, nome: "Professora Exemplo", email: "prof@example.com" },
    quantidadeFavoritos: 0,
    quantidadeAdaptacoes: 0,
    isGeradoIA: true,
    isDerivado: true,
    habilidadesBncc: [
      {
        id: 8,
        codigo: "EF06CO01",
        descricao: "Classificar informações em coleções",
        eixoComputacao: "Pensamento Computacional",
      },
    ],
    planoOrigem: { id: 41, titulo: "Plano original" },
  };
  const planoService = {
    getHabilidades: vi.fn(() => of([habilidade])),
    getPlanoPorId: vi.fn(() => of(planoPersistidoApi)),
    cadastrarPlano: vi.fn(() =>
      of({
        id: 77,
        titulo: "Plano adaptado salvo no banco",
        statusPublicacao: "PENDENTE_MODERACAO",
      }),
    ),
    atualizarPlano: vi.fn(() =>
      of({
        id: 77,
        titulo: "Plano adaptado editado",
        statusPublicacao: "PENDENTE_MODERACAO",
      }),
    ),
    getPlanDownloadUrl: vi.fn(() =>
      of({
        idPlano: 77,
        urlDownload: "https://storage.example/documentos/plano-77.pdf",
      }),
    ),
  };

  beforeEach(async () => {
    dialog.alert.mockReset();
    dialog.alert.mockResolvedValue(undefined);
    dialog.confirm.mockReset();
    dialog.confirm.mockResolvedValue({ role: "confirm" });
    planoService.getHabilidades.mockClear();
    planoService.getPlanoPorId.mockClear();
    planoService.cadastrarPlano.mockClear();
    planoService.atualizarPlano.mockClear();
    planoService.getPlanDownloadUrl.mockClear();
    planoService.getHabilidades.mockReturnValue(of([habilidade]));
    planoService.getPlanoPorId.mockReturnValue(of(planoPersistidoApi));
    planoService.atualizarPlano.mockReturnValue(
      of({
        id: 77,
        titulo: "Plano adaptado editado",
        statusPublicacao: "PENDENTE_MODERACAO",
      }),
    );
    planoService.getPlanDownloadUrl.mockReturnValue(
      of({
        idPlano: 77,
        urlDownload: "https://storage.example/documentos/plano-77.pdf",
      }),
    );
    localStorage.removeItem("desplugai-plan");
    history.replaceState({}, "");

    await TestBed.configureTestingModule({
      declarations: [PlanoIaPage],
      imports: [FormsModule, IonicModule.forRoot(), RouterTestingModule],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: "77" }) } },
        },
        { provide: AppDialogService, useValue: dialog },
        { provide: PlanoAulaService, useValue: planoService },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    navigateSpy = vi.spyOn(router, "navigate").mockResolvedValue(true);

    fixture = TestBed.createComponent(PlanoIaPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it("loads the persisted adapted plan from the API using the route :id and omits removed fields from DOM", () => {
    expect(planoService.getPlanoPorId).toHaveBeenCalledWith(77);
    expect(component.plan.id).toBe(77);
    expect(component.plan.title).toBe("Plano adaptado salvo no banco");
    expect(component.plan.origin.id).toBe(41);
    expect(component.plan.methodology).toBe("Metodologia persistida");
    expect(component.plan.status).toBe("PENDENTE_MODERACAO");
    expect(component.statusLabel).toBe("Pendente de moderação");
    expect(component.hasUnsavedChanges).toBe(false);
    expect(component.loadingPlan).toBe(false);

    const renderedText = (fixture.nativeElement as HTMLElement).textContent ?? "";
    const renderedHtml = (fixture.nativeElement as HTMLElement).innerHTML;
    expect(renderedText).not.toContain("Justificativa da adaptação");
    expect(renderedText).not.toContain("Objetivo de aprendizagem");
    expect(renderedText).not.toContain("Passo a passo detalhado");
    expect(renderedHtml).not.toContain("Instruções adicionais do professor");
    expect(renderedHtml).not.toContain("Orientações do professor");
    expect(renderedText).toContain("Metodologia");
    expect(renderedText).toContain("Materiais necessários");
    expect(renderedText).toContain("Critérios de avaliação");
    expect(renderedText).toContain("Habilidade BNCC");
    expect(renderedText).toContain("Pendente de moderação");
    expect(component.selectPopoverOptions).toEqual({
      cssClass: "desplugai-select-popover",
      reference: "trigger",
      size: "cover",
      side: "bottom",
      alignment: "start",
    });
  });

  it("opens confirmation popup and cancels without saving or redirecting when user chooses Cancelar", async () => {
    dialog.confirm.mockResolvedValueOnce({ role: "cancel" });
    component.plan.title = "Edição cancelada";
    component.persistPlan();

    await component.savePlan();

    expect(dialog.confirm).toHaveBeenCalledWith({
      title: "Confirmar salvamento",
      message: "Deseja salvar e publicar o plano?",
      buttons: [
        { text: "Cancelar", role: "cancel" },
        { text: "Continuar", role: "confirm" },
      ],
    });
    expect(planoService.atualizarPlano).not.toHaveBeenCalled();
    expect(planoService.cadastrarPlano).not.toHaveBeenCalled();
    expect(navigateSpy).not.toHaveBeenCalled();
    expect(component.hasUnsavedChanges).toBe(true);
    expect(component.saving).toBe(false);
    expect(component.confirmingSave).toBe(false);
  });

  it("confirms via popup, updates the same persisted ID via PUT, respects PENDENTE_MODERACAO status, and redirects to /perfil-professor", async () => {
    component.plan.title = "Plano adaptado editado";
    component.plan.summary = "Resumo editado";
    component.persistPlan();

    await component.savePlan();

    expect(dialog.confirm).toHaveBeenCalledTimes(1);
    expect(planoService.atualizarPlano).toHaveBeenCalledWith(
      77,
      expect.objectContaining({
        titulo: "Plano adaptado editado",
        resumo: "Resumo editado",
        metodologia: "Metodologia persistida",
        planoOrigem: { id: 41 },
        habilidadesPlano: [{ habilidade: { id: 8 } }],
        isGeradoIA: true,
        isDerivado: true,
      }),
    );
    expect(planoService.cadastrarPlano).not.toHaveBeenCalled();
    expect(planoService.getPlanDownloadUrl).not.toHaveBeenCalled();
    expect(component.plan.id).toBe(77);
    expect(component.plan.status).toBe("PENDENTE_MODERACAO");
    expect(component.statusLabel).toBe("Pendente de moderação");
    expect(dialog.alert).toHaveBeenCalledWith(
      expect.stringContaining("pendente de moderação"),
      "Plano salvo",
    );
    expect(dialog.alert).not.toHaveBeenCalledWith(
      expect.stringContaining("está publicado"),
      expect.anything(),
    );
    expect(navigateSpy).toHaveBeenCalledWith(
      ["/perfil-professor"],
      expect.objectContaining({
        state: {
          planoSalvoId: 77,
          planoSalvoStatus: "PENDENTE_MODERACAO",
        },
      }),
    );
    expect(component.hasUnsavedChanges).toBe(false);
    expect(component.saveCompleted).toBe(true);
    expect(component.saving).toBe(false);
  });

  it("prevents duplicate popups and duplicate PUT requests on repeated clicks", async () => {
    let resolveConfirm!: (value: { role?: string }) => void;
    dialog.confirm.mockImplementationOnce(
      () => new Promise<{ role?: string }>((resolve) => { resolveConfirm = resolve; }),
    );
    const putSubject = new Subject<PlanoAulaResponse>();
    planoService.atualizarPlano.mockReturnValueOnce(putSubject);

    const primeiraChamada = component.savePlan();
    // Clique repetido enquanto o pop-up ainda está aberto
    await component.savePlan();
    expect(dialog.confirm).toHaveBeenCalledTimes(1);

    resolveConfirm({ role: "confirm" });
    await new Promise((resolve) => setTimeout(resolve, 0));

    // Clique repetido enquanto a requisição PUT está em andamento
    await component.savePlan();
    expect(planoService.atualizarPlano).toHaveBeenCalledTimes(1);
    expect(navigateSpy).not.toHaveBeenCalled();

    putSubject.next({
      id: 77,
      titulo: "Plano adaptado salvo no banco",
      statusPublicacao: "PUBLICADO",
    });
    putSubject.complete();
    await primeiraChamada;

    expect(planoService.atualizarPlano).toHaveBeenCalledTimes(1);
    expect(component.plan.status).toBe("PUBLICADO");
    expect(navigateSpy).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledWith(
      ["/perfil-professor"],
      expect.objectContaining({
        state: {
          planoSalvoId: 77,
          planoSalvoStatus: "PUBLICADO",
        },
      }),
    );
  });

  it("requests the PDF download URL for the saved ID and triggers a temporary hidden anchor", () => {
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const appendSpy = vi.spyOn(document.body, "appendChild");
    const removeSpy = vi.spyOn(HTMLAnchorElement.prototype, "remove");

    component.downloadPlan();

    expect(planoService.getPlanDownloadUrl).toHaveBeenCalledWith(77);
    expect(appendSpy).toHaveBeenCalled();
    const anchor = appendSpy.mock.calls.find(
      (call) => call[0] instanceof HTMLAnchorElement,
    )?.[0] as HTMLAnchorElement | undefined;
    expect(anchor).toBeDefined();
    expect(anchor?.hidden).toBe(true);
    expect(anchor?.href).toBe("https://storage.example/documentos/plano-77.pdf");
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(removeSpy).toHaveBeenCalledTimes(1);
    expect(component.downloading).toBe(false);
    expect(component.pdfGenerated).toBe(true);
    expect(component.downloadError).toBe("");

    clickSpy.mockRestore();
    appendSpy.mockRestore();
    removeSpy.mockRestore();
  });

  it("uses the exact same ID for PDF download after editing and saving the plan", async () => {
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);

    component.plan.title = "Título revisado antes do PDF";
    component.persistPlan();
    await component.savePlan();

    expect(planoService.getPlanDownloadUrl).not.toHaveBeenCalled();

    component.downloadPlan();

    expect(planoService.atualizarPlano).toHaveBeenCalledTimes(1);
    expect(planoService.cadastrarPlano).not.toHaveBeenCalled();
    expect(planoService.getPlanDownloadUrl).toHaveBeenCalledWith(77);
    expect(component.plan.id).toBe(77);

    clickSpy.mockRestore();
  });

  it("blocks download while there are unsaved local edits", () => {
    component.plan.title = "Alteração ainda não salva";
    component.persistPlan();

    component.downloadPlan();

    expect(planoService.getPlanDownloadUrl).not.toHaveBeenCalled();
    expect(component.downloadError).toContain("alterações não salvas");
  });

  it("prevents duplicate download requests while one is in flight", () => {
    const subject = new Subject<PlanoAulaDownloadResponse>();
    planoService.getPlanDownloadUrl.mockReturnValue(subject);
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);

    component.downloadPlan();
    component.downloadPlan();

    expect(planoService.getPlanDownloadUrl).toHaveBeenCalledTimes(1);
    expect(component.downloading).toBe(true);

    subject.next({
      idPlano: 77,
      urlDownload: "https://storage.example/documentos/plano-77.pdf",
    });
    subject.complete();

    expect(component.downloading).toBe(false);
    expect(component.pdfGenerated).toBe(true);
    clickSpy.mockRestore();
  });

  it("handles first-generation PDF timeout without treating it as success and allows retry", () => {
    const timeoutErr = new Error("Timeout has occurred");
    timeoutErr.name = "TimeoutError";
    planoService.getPlanDownloadUrl.mockReturnValueOnce(throwError(() => timeoutErr));

    component.downloadPlan();

    expect(component.downloading).toBe(false);
    expect(component.pdfGenerated).toBe(false);
    expect(component.downloadError).toContain("tempo limite");

    // Permite tentar novamente com sucesso
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    planoService.getPlanDownloadUrl.mockReturnValueOnce(
      of({
        idPlano: 77,
        urlDownload: "https://storage.example/documentos/plano-77.pdf",
      }),
    );

    component.downloadPlan();

    expect(component.downloading).toBe(false);
    expect(component.pdfGenerated).toBe(true);
    expect(component.downloadError).toBe("");
    clickSpy.mockRestore();
  });

  it("handles API errors and mismatched plan IDs cleanly during PDF download", () => {
    planoService.getPlanDownloadUrl.mockReturnValueOnce(
      of({
        idPlano: 999,
        urlDownload: "https://storage.example/documentos/outro.pdf",
      }),
    );

    component.downloadPlan();

    expect(component.pdfGenerated).toBe(false);
    expect(component.downloadError).toContain("outro plano");

    planoService.getPlanDownloadUrl.mockReturnValueOnce(
      throwError(() => ({ status: 500, error: { message: "Erro ao gerar PDF" } })),
    );

    component.downloadPlan();

    expect(component.downloading).toBe(false);
    expect(component.pdfGenerated).toBe(false);
    expect(component.downloadError).toBe("Erro ao gerar PDF");
  });

  it("stops loading, displays error, and does not redirect when updating adapted plan fails", async () => {
    planoService.atualizarPlano.mockReturnValue(
      throwError(() => ({ status: 500, error: { message: "Erro ao atualizar plano." } })),
    );

    await component.savePlan();

    expect(component.saving).toBe(false);
    expect(component.saveCompleted).toBe(false);
    expect(component.saveError).toBe("Erro ao atualizar plano.");
    expect(navigateSpy).not.toHaveBeenCalled();
  });
});

describe("PlanoIaPage -> PerfilProfessorPage -> DetalhesPlanoPage real routing integration", () => {
  it("confirms save, updates same ID via PUT, redirects to /perfil-professor showing the saved plan, navigates to /detalhes-plano/:id and downloads PDF", async () => {
    const { Component, signal } = await import("@angular/core");
    const { RouteReuseStrategy } = await import("@angular/router");
    const { IonicRouteStrategy } = await import("@ionic/angular/lazy");
    const { AppRoutingModule } = await import("../app-routing.module");
    const { AuthService } = await import("../security/auth.service");
    const { PerfilService } = await import("../services/perfil.service");
    const { DetalhesPlanoPage } = await import("../detalhes-plano/detalhes-plano.page");

    @Component({
      standalone: false,
      template: "<ion-app><ion-router-outlet></ion-router-outlet></ion-app>",
    })
    class TestHostComponent {}

    const planoAdaptado: PlanoAula = {
      id: 210007,
      titulo: "Plano adaptado integrado",
      resumo: "Resumo atualizado",
      imagemCapa: "/assets/image/logo.png",
      status: "Pendente de moderação",
      etapaEnsino: "Anos Finais",
      anosIndicados: "6º ano",
      duracao: "50 minutos",
      eixoBNCC: "Pensamento Computacional",
      tipoAtividade: "Desplugada",
      componentesCurriculares: "Computação",
      materiaisNecessarios: "Papel\nCartões",
      metodologia: "Metodologia atualizada",
      criteriosAvaliacao: "Rubrica formativa",
      autor: { id: 60001, nome: "Professora Teste", email: "prof@test.com.br" },
      quantidadeFavoritos: 0,
      quantidadeAdaptacoes: 0,
      isGeradoIA: true,
      isDerivado: true,
      habilidadesBncc: [
        {
          id: 8,
          codigo: "EF06CO01",
          descricao: "Classificar informações em coleções",
          eixoComputacao: "Pensamento Computacional",
        },
      ],
      planoOrigem: { id: 120001, titulo: "Plano original" },
    };

    const sessaoSignal = signal({
      usuarioId: 60001,
      nome: "Professora Teste",
      email: "prof@test.com.br",
      token: "jwt-valido-teste",
      perfil: "ROLE_PROFESSOR",
      dataExpiracao: "2099-01-01T00:00:00Z",
    });

    const dialogMock = {
      confirm: vi.fn(async () => ({ role: "confirm" })),
      alert: vi.fn(async () => undefined),
    };

    const planoServiceMock = {
      getHabilidades: vi.fn(() =>
        of([
          {
            id: 8,
            codigo: "EF06CO01",
            descricao: "Classificar informações em coleções",
            eixoComputacao: "PENSAMENTO_COMPUTACIONAL",
            componenteCurricular: "Computação",
          },
        ]),
      ),
      getPlanoPorId: vi.fn(() => of(planoAdaptado)),
      atualizarPlano: vi.fn(() =>
        of({
          id: 210007,
          titulo: "Plano adaptado integrado editado",
          statusPublicacao: "PENDENTE_MODERACAO",
        }),
      ),
      cadastrarPlano: vi.fn(),
      getPlanosPorAutor: vi.fn(() =>
        of({
          content: [{ ...planoAdaptado, titulo: "Plano adaptado integrado editado" }],
          totalPages: 1,
          totalElements: 1,
          size: 50,
          number: 0,
          first: true,
          last: true,
          empty: false,
        }),
      ),
      getFeedbacksPorPlano: vi.fn(() => of([])),
      getPlanDownloadUrl: vi.fn(() =>
        of({
          idPlano: 210007,
          urlDownload: "https://storage.example/documentos/plano-210007.pdf",
        }),
      ),
      getAutorIniciais: vi.fn(() => "PT"),
    };

    const perfilServiceMock = {
      getPerfil: vi.fn(() =>
        of({
          id: 60001,
          name: "Professora Teste",
          email: "prof@test.com.br",
          photo: null,
          role: "professor" as const,
          secretaria: "Secretaria Municipal",
          cidade: "Afogados da Ingazeira",
          estado: "PE",
          uf: "PE",
          statusHomologacao: "APROVADO",
          statusVinculo: "VINCULADO",
          dataRegistro: "2026-02-08T12:00:00Z",
          dataHomologacao: "2026-02-10T14:00:00Z",
        }),
      ),
    };

    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      declarations: [TestHostComponent],
      imports: [IonicModule.forRoot(), AppRoutingModule],
      providers: [
        { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
        { provide: PlanoAulaService, useValue: planoServiceMock },
        { provide: PerfilService, useValue: perfilServiceMock },
        { provide: AppDialogService, useValue: dialogMock },
        {
          provide: AuthService,
          useValue: {
            obterTokenValido: () => "jwt-valido-teste",
            sessaoAtual: sessaoSignal.asReadonly(),
            atualizarPerfilLocal: () => undefined,
          },
        },
      ],
    }).compileComponents();

    const hostFixture = TestBed.createComponent(TestHostComponent);
    hostFixture.detectChanges();

    const realRouter = TestBed.inject(Router);
    expect(await realRouter.navigate(["/plano-ia", 210007])).toBe(true);
    hostFixture.detectChanges();

    const planoIaDebug = hostFixture.debugElement.children[0]?.query(
      (el) => el.componentInstance instanceof PlanoIaPage,
    );
    expect(planoIaDebug).toBeTruthy();
    const planoIaInstance = planoIaDebug!.componentInstance as PlanoIaPage;
    planoIaInstance.plan.title = "Plano adaptado integrado editado";
    planoIaInstance.persistPlan();

    await planoIaInstance.savePlan();
    await new Promise((resolve) => setTimeout(resolve, 30));
    hostFixture.detectChanges();

    expect(dialogMock.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Deseja salvar e publicar o plano?" }),
    );
    expect(planoServiceMock.atualizarPlano).toHaveBeenCalledWith(210007, expect.any(Object));
    expect(planoServiceMock.cadastrarPlano).not.toHaveBeenCalled();
    expect(realRouter.url).toBe("/perfil-professor");
    expect(planoServiceMock.getPlanosPorAutor).toHaveBeenCalledWith(60001, 0, 50);

    const perfilEl = hostFixture.nativeElement.querySelector("app-perfil-professor") as HTMLElement | null;
    expect(perfilEl).not.toBeNull();
    expect(perfilEl?.textContent).toContain("Plano adaptado integrado editado");
    expect(perfilEl?.textContent).toContain("Pendente de moderação");

    // Professor acessa detalhes do plano salvo e solicita download do PDF
    expect(await realRouter.navigate(["/detalhes-plano", 210007])).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 20));
    hostFixture.detectChanges();

    const detalhesDebug = hostFixture.debugElement.children[0]?.query(
      (el) => el.componentInstance instanceof DetalhesPlanoPage,
    );
    expect(detalhesDebug).toBeTruthy();
    const detalhesInstance = detalhesDebug!.componentInstance as InstanceType<typeof DetalhesPlanoPage>;
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);

    detalhesInstance.downloadPlan(210007);

    expect(planoServiceMock.getPlanDownloadUrl).toHaveBeenCalledWith(210007);
    expect(detalhesInstance.isPdfGeneratedFor(210007)).toBe(true);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    clickSpy.mockRestore();
  }, 15000);
});
