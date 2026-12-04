import { ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router } from "@angular/router";
import { NavController } from "@ionic/angular/lazy";
import { finalize, firstValueFrom, timeout } from "rxjs";
import { addIcons } from "ionicons";
import { AppDialogService } from "../shared/app-dialog/app-dialog.service";
import {
  EtapaEnsino,
  HabilidadeBncc,
  PlanoAula,
  PlanoAulaRequest,
  PlanoAulaService,
} from "../services/plano-aula.service";
import {
  BnccSkill,
  createDefaultLessonPlan,
  LessonPlan,
  normalizeLessonPlan,
  teachingStageForGrade,
  toApiActivityType,
} from "./lesson-plan-adaptation.model";
import {
  arrowBackOutline,
  checkmarkCircleOutline,
  checkmarkOutline,
  downloadOutline,
  personOutline,
  saveOutline,
} from "ionicons/icons";

@Component({
  selector: "app-plano-ia",
  templateUrl: "./plano-ia.page.html",
  styleUrls: ["./plano-ia.page.scss"],
  standalone: false,
})
export class PlanoIaPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly navCtrl = inject(NavController, { optional: true });
  private readonly dialog = inject(AppDialogService);
  private readonly planoAulaService = inject(PlanoAulaService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  loadingPlan = false;
  loadError = "";
  confirmingSave = false;
  saving = false;
  saveCompleted = false;
  hasUnsavedChanges = false;
  saveError = "";
  downloading = false;
  pdfGenerated = false;
  downloadError = "";

  private habilidadesCatalogo: HabilidadeBncc[] = [];
  private loadedPlanId: number | null = null;

  readonly selectPopoverOptions = {
    cssClass: "desplugai-select-popover",
    reference: "trigger",
    size: "cover",
    side: "bottom",
    alignment: "start",
  };

  readonly grades = [
    "1º ano",
    "2º ano",
    "3º ano",
    "4º ano",
    "5º ano",
    "6º ano",
    "7º ano",
    "8º ano",
    "9º ano",
    "Ensino médio",
    "1º ano do Ensino Médio",
    "2º ano do Ensino Médio",
    "3º ano do Ensino Médio",
  ];

  readonly durations = [
    "30 minutos",
    "45 minutos",
    "50 minutos",
    "60 minutos",
    "90 minutos",
    "2 aulas",
  ];

  readonly activityTypes = [
    "Plano de Aula",
    "Desplugada",
    "Atividade desplugada",
    "Maker",
    "Atividade maker",
    "Digital",
    "Atividade digital",
  ];

  readonly skills: BnccSkill[] = [
    {
      code: "EF06CO01",
      title: "Classificar informações em coleções",
      description:
        "Resolver problemas por meio da decomposição e da construção de sequências lógicas de instruções.",
    },
    {
      code: "EF06CO02",
      title: "Elaborar algoritmos com instruções",
      description:
        "Criar e testar sequências de passos para solucionar problemas individualmente e em colaboração.",
    },
    {
      code: "EF06CO03",
      title: "Descrever soluções com precisão",
      description:
        "Representar soluções por meio de sequências, fluxos e instruções claras.",
    },
    {
      code: "EF07CO01",
      title: "Criar estratégias para problemas",
      description:
        "Elaborar estratégias usando decomposição, padrões e sequências lógicas.",
    },
    {
      code: "EF07CO02",
      title: "Testar e aperfeiçoar algoritmos",
      description:
        "Executar e revisar algoritmos, identificando erros e propondo melhorias.",
    },
    {
      code: "EF07CO03",
      title: "Construir soluções por decomposição",
      description:
        "Dividir problemas complexos em partes menores e reconhecer relações.",
    },
    {
      code: "EF08CO04",
      title: "Analisar estratégias de solução",
      description:
        "Comparar algoritmos e avaliar clareza, eficiência e capacidade de resolução.",
    },
    {
      code: "EF09CO01",
      title: "Avaliar soluções computacionais",
      description:
        "Analisar soluções considerando correção, clareza e possibilidades de aprimoramento.",
    },
  ];

  plan: LessonPlan = createDefaultLessonPlan();

  get gradesDisponiveis(): string[] {
    return this.plan.grade && !this.grades.includes(this.plan.grade)
      ? [this.plan.grade, ...this.grades]
      : this.grades;
  }

  get duracoesDisponiveis(): string[] {
    return this.plan.duration && !this.durations.includes(this.plan.duration)
      ? [this.plan.duration, ...this.durations]
      : this.durations;
  }

  get tiposAtividadeDisponiveis(): string[] {
    return this.plan.activityType && !this.activityTypes.includes(this.plan.activityType)
      ? [this.plan.activityType, ...this.activityTypes]
      : this.activityTypes;
  }

  get habilidadesDisponiveis(): BnccSkill[] {
    const mapa = new Map<string, BnccSkill>();
    for (const skill of this.plan.skillDetails) {
      mapa.set(skill.code, skill);
    }
    for (const item of this.habilidadesCatalogo) {
      if (!mapa.has(item.codigo)) {
        mapa.set(item.codigo, {
          id: item.id,
          code: item.codigo,
          title: item.codigo,
          description: item.descricao,
        });
      }
    }
    for (const skill of this.skills) {
      if (!mapa.has(skill.code)) {
        mapa.set(skill.code, skill);
      }
    }
    return [...mapa.values()];
  }

  get possuiIdPersistido(): boolean {
    return typeof this.plan.id === "number" &&
      Number.isSafeInteger(this.plan.id) &&
      this.plan.id > 0;
  }

  get statusLabel(): string {
    switch (this.plan.status) {
      case "PUBLICADO":
        return "Publicado";
      case "PENDENTE_MODERACAO":
        return "Pendente de moderação";
      case "ARQUIVADO":
        return "Arquivado";
      default:
        return "Rascunho";
    }
  }

  constructor() {
    addIcons({
      arrowBackOutline,
      checkmarkCircleOutline,
      checkmarkOutline,
      downloadOutline,
      personOutline,
      saveOutline,
    });
  }

  ngOnInit(): void {
    this.carregarCatalogoHabilidades();
    if (this.route.paramMap) {
      this.route.paramMap
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((params) => {
          const raw = params.get("id");
          const parsed = raw ? Number(raw) : NaN;
          if (Number.isSafeInteger(parsed) && parsed > 0) {
            if (parsed !== this.loadedPlanId) {
              this.carregarPlanoPeloId(parsed);
            }
          } else if (this.loadedPlanId === null) {
            this.inicializarPlanoAtual();
          }
        });
      return;
    }
    this.inicializarPlanoAtual();
  }

  ionViewWillEnter(): void {
    const routeId = this.obterIdDaRota();
    if (routeId !== null && routeId !== this.loadedPlanId) {
      this.carregarPlanoPeloId(routeId);
    }
  }

  private carregarPlanoPeloId(routeId: number): void {
    const contextoAuxiliar = this.obterContextoAuxiliarParaId(routeId);
    if (contextoAuxiliar) {
      this.plan = contextoAuxiliar;
      this.hasUnsavedChanges = false;
    }
    this.buscarPlanoPersistidoPorId(routeId, contextoAuxiliar);
  }

  recarregarPlano(): void {
    const routeId = this.obterIdDaRota();
    if (routeId !== null) {
      this.buscarPlanoPersistidoPorId(routeId, this.obterContextoAuxiliarParaId(routeId));
    }
  }

  private obterIdDaRota(): number | null {
    const raw = this.route.snapshot.paramMap.get("id");
    if (!raw) {
      return null;
    }
    const parsed = Number(raw);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }

  private inicializarPlanoAtual(): void {
    const routeId = this.obterIdDaRota();
    if (routeId !== null) {
      const contextoAuxiliar = this.obterContextoAuxiliarParaId(routeId);
      if (contextoAuxiliar) {
        this.plan = contextoAuxiliar;
        this.hasUnsavedChanges = false;
      }
      this.buscarPlanoPersistidoPorId(routeId, contextoAuxiliar);
      return;
    }

    const navigationPlan =
      this.router.getCurrentNavigation()?.extras.state?.["planoAdaptado"];
    if (navigationPlan !== undefined && this.carregarPlanoLocal(navigationPlan)) {
      return;
    }

    const historyPlan = history.state?.planoAdaptado;
    if (historyPlan !== undefined && this.carregarPlanoLocal(historyPlan)) {
      return;
    }

    const savedPlan = localStorage.getItem("desplugai-plan");
    if (savedPlan) {
      try {
        if (this.carregarPlanoLocal(JSON.parse(savedPlan) as unknown)) {
          return;
        }
      } catch (error) {
        console.error("Não foi possível ler o plano salvo.", error);
      }
      localStorage.removeItem("desplugai-plan");
    }
  }

  private obterContextoAuxiliarParaId(id: number): LessonPlan | null {
    const candidatos: unknown[] = [
      this.router.getCurrentNavigation()?.extras.state?.["planoAdaptado"],
      history.state?.planoAdaptado,
    ];
    try {
      const salvo = localStorage.getItem("desplugai-plan");
      if (salvo) {
        candidatos.push(JSON.parse(salvo) as unknown);
      }
    } catch {
      // ignora rascunho corrompido
    }

    for (const candidato of candidatos) {
      if (!candidato || typeof candidato !== "object") {
        continue;
      }
      try {
        const normalizado = normalizeLessonPlan(candidato);
        if (normalizado.id === id) {
          return normalizado;
        }
      } catch {
        // ignora formato inválido
      }
    }
    return null;
  }

  private buscarPlanoPersistidoPorId(
    id: number,
    contextoAuxiliar: LessonPlan | null,
  ): void {
    this.loadingPlan = true;
    this.loadError = "";
    this.downloadError = "";
    this.pdfGenerated = false;
    this.cdr.markForCheck();

    this.planoAulaService
      .getPlanoPorId(id)
      .pipe(
        timeout(30000),
        finalize(() => {
          this.loadingPlan = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (planoApi) => {
          this.plan = this.mapearPlanoApiParaModelo(planoApi, contextoAuxiliar);
          this.loadedPlanId = planoApi.id;
          this.hasUnsavedChanges = false;
          this.saveCompleted = false;
          this.salvarRascunhoNoNavegador();
          this.cdr.markForCheck();
        },
        error: (error: unknown) => {
          console.error("Não foi possível carregar o plano adaptado pelo ID.", error);
          this.loadError =
            "Não foi possível carregar o plano adaptado a partir do servidor. Tente novamente.";
          this.cdr.markForCheck();
        },
      });
  }

  private mapearPlanoApiParaModelo(
    planoApi: PlanoAula,
    contextoAuxiliar: LessonPlan | null,
  ): LessonPlan {
    const statusMap: Record<PlanoAula["status"], LessonPlan["status"]> = {
      Publicado: "PUBLICADO",
      "Pendente de moderação": "PENDENTE_MODERACAO",
      Rascunho: "RASCUNHO",
      Arquivado: "ARQUIVADO",
    };
    const etapaMap: Record<PlanoAula["etapaEnsino"], string> = {
      "Educação Infantil": "Educação Infantil",
      "Anos Iniciais": "Ensino Fundamental — Anos Iniciais",
      "Anos Finais": "Ensino Fundamental — Anos Finais",
      "Ensino Médio": "Ensino Médio",
    };

    const skillDetails: BnccSkill[] = (planoApi.habilidadesBncc ?? []).map((hab) => ({
      ...(Number.isSafeInteger(hab.id) && hab.id > 0 ? { id: hab.id } : {}),
      code: hab.codigo,
      title: hab.codigo,
      description: hab.descricao,
    }));

    const grade =
      planoApi.anosIndicados?.trim() ||
      contextoAuxiliar?.grade ||
      "6º ano";

    const materials = planoApi.materiaisNecessarios
      ? planoApi.materiaisNecessarios
          .split(/[\n,;]/)
          .map((item) => item.trim())
          .filter(Boolean)
      : (planoApi.materiais ?? contextoAuxiliar?.materials ?? []);

    const curricularComponents = planoApi.componentesCurriculares
      ? planoApi.componentesCurriculares
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
      : (contextoAuxiliar?.curricularComponents ?? ["Computação"]);

    const assessment =
      planoApi.criteriosAvaliacao?.trim() ||
      planoApi.descricaoCompleta?.replace(/^Critérios de avaliação:\s*/i, "").trim() ||
      contextoAuxiliar?.assessment ||
      "";

    return normalizeLessonPlan({
      id: planoApi.id,
      status: statusMap[planoApi.status] ?? "PENDENTE_MODERACAO",
      imageCover: planoApi.imagemCapa || contextoAuxiliar?.imageCover || "",
      title: planoApi.titulo,
      summary: planoApi.resumo,
      grade,
      teachingStage: etapaMap[planoApi.etapaEnsino] ?? teachingStageForGrade(grade),
      duration: planoApi.duracao?.trim() || contextoAuxiliar?.duration || "50 minutos",
      activityType: planoApi.tipoAtividade || contextoAuxiliar?.activityType || "Plano de Aula",
      curricularComponents,
      skillCodes: skillDetails.length
        ? skillDetails.map((skill) => skill.code)
        : (contextoAuxiliar?.skillCodes ?? ["EF06CO01"]),
      skillDetails: skillDetails.length
        ? skillDetails
        : (contextoAuxiliar?.skillDetails ?? []),
      methodology:
        planoApi.metodologia?.trim() ||
        planoApi.comoRealizar?.trim() ||
        contextoAuxiliar?.methodology ||
        "",
      materials,
      availableMaterials: contextoAuxiliar?.availableMaterials ?? [],
      classProfile: contextoAuxiliar?.classProfile ?? "",
      assessment,
      generatedByAI: planoApi.isGeradoIA ?? true,
      isDerived: planoApi.isDerivado ?? true,
      adaptationContextId: contextoAuxiliar?.adaptationContextId ?? null,
      origin: {
        id: planoApi.planoOrigem?.id ?? contextoAuxiliar?.origin.id ?? null,
        title: planoApi.planoOrigem?.titulo ?? contextoAuxiliar?.origin.title ?? "",
        author: contextoAuxiliar?.origin.author ?? "",
      },
    });
  }

  private carregarCatalogoHabilidades(): void {
    this.planoAulaService.getHabilidades(0, 500).subscribe({
      next: (habilidades) => {
        this.habilidadesCatalogo = habilidades;
        this.cdr.markForCheck();
      },
      error: (error: unknown) => {
        console.error("Não foi possível carregar o catálogo de habilidades BNCC.", error);
      },
    });
  }

  private carregarPlanoLocal(value: unknown): boolean {
    try {
      this.plan = normalizeLessonPlan(value);
      this.loadedPlanId = this.plan.id;
      this.hasUnsavedChanges = false;
    } catch (error) {
      console.error("Não foi possível carregar o plano adaptado.", error);
      return false;
    }

    this.salvarRascunhoNoNavegador();
    return true;
  }

  private salvarRascunhoNoNavegador(): void {
    try {
      localStorage.setItem("desplugai-plan", JSON.stringify(this.plan));
    } catch (error) {
      console.error("Não foi possível salvar o plano adaptado no navegador.", error);
    }
  }

  get selectedSkill(): BnccSkill {
    return (
      this.habilidadesDisponiveis.find((skill) => skill.code === this.plan.skillCodes[0]) ??
      this.skills[0]
    );
  }

  get selectedSkillCode(): string {
    return this.selectedSkill.code;
  }

  set selectedSkillCode(code: string) {
    this.plan.skillCodes = [code];
  }

  get materialsText(): string {
    return this.plan.materials.join("\n");
  }

  set materialsText(value: string) {
    this.plan.materials = value
      .split(/[\n,;]/)
      .map((material) => material.trim())
      .filter(Boolean);
  }

  get availableMaterialsText(): string {
    return this.plan.availableMaterials.join("\n");
  }

  set availableMaterialsText(value: string) {
    this.plan.availableMaterials = value
      .split(/[\n,;]/)
      .map((material) => material.trim())
      .filter(Boolean);
  }

  get curricularComponentsText(): string {
    return this.plan.curricularComponents.join(", ");
  }

  set curricularComponentsText(value: string) {
    this.plan.curricularComponents = value
      .split(",")
      .map((component) => component.trim())
      .filter(Boolean);
  }

  updateTeachingStage(): void {
    this.plan.teachingStage = teachingStageForGrade(this.plan.grade);
    this.persistPlan();
  }

  persistPlan(): void {
    this.hasUnsavedChanges = true;
    this.saveCompleted = false;
    this.pdfGenerated = false;
    this.downloadError = "";
    this.salvarRascunhoNoNavegador();
  }

  backToHome(): void {
    void this.router.navigateByUrl("/home");
  }

  openProfile(): void {
    void this.router.navigateByUrl("/perfil-professor");
  }

  async savePlan(): Promise<void> {
    if (this.saving || this.confirmingSave || this.loadingPlan) return;

    this.confirmingSave = true;
    this.saveError = "";
    this.cdr.markForCheck();

    let confirmou = false;
    try {
      const resultado = await this.dialog.confirm({
        title: "Confirmar salvamento",
        message: "Deseja salvar e publicar o plano?",
        buttons: [
          { text: "Cancelar", role: "cancel" },
          { text: "Continuar", role: "confirm" },
        ],
      });
      confirmou = resultado?.role === "confirm";
    } catch (dialogError) {
      console.error("Não foi possível exibir o pop-up de confirmação.", dialogError);
      return;
    } finally {
      this.confirmingSave = false;
      this.cdr.markForCheck();
    }

    if (!confirmou) {
      return;
    }

    this.saving = true;
    this.saveError = "";
    this.downloadError = "";
    this.cdr.markForCheck();

    let statusFinalSalvo: LessonPlan["status"] = this.plan.status;
    let idFinalSalvo: number | null = null;

    try {
      const habilidades = this.habilidadesCatalogo.length > 0
        ? this.habilidadesCatalogo
        : await firstValueFrom(
            this.planoAulaService.getHabilidades(0, 500).pipe(timeout(30000)),
          );
      if (habilidades.length > 0) {
        this.habilidadesCatalogo = habilidades;
      }

      const planoExistenteId =
        typeof this.plan.id === "number" &&
        Number.isSafeInteger(this.plan.id) &&
        this.plan.id > 0
          ? this.plan.id
          : null;

      if (planoExistenteId !== null && this.plan.origin.id === planoExistenteId) {
        throw new Error("Não é permitido sobrescrever o plano original.");
      }

      const dados = this.buildPlanRequest(habilidades);
      const requisicao$ = planoExistenteId !== null
        ? this.planoAulaService.atualizarPlano(planoExistenteId, dados)
        : this.planoAulaService.cadastrarPlano(dados);

      const resposta = await firstValueFrom(requisicao$.pipe(timeout(30000)));

      if (!Number.isSafeInteger(resposta?.id) || resposta.id <= 0) {
        throw new Error("O servidor não confirmou um identificador válido ao salvar o plano adaptado.");
      }

      if (planoExistenteId !== null && resposta.id !== planoExistenteId) {
        throw new Error("O servidor retornou um identificador diferente ao atualizar o plano adaptado.");
      }

      if (this.plan.origin.id !== null && resposta.id === this.plan.origin.id) {
        throw new Error("O servidor retornou o mesmo ID do plano original.");
      }

      const statusValidos: LessonPlan["status"][] = [
        "PUBLICADO",
        "PENDENTE_MODERACAO",
        "RASCUNHO",
        "ARQUIVADO",
      ];
      const statusRetornado = statusValidos.includes(
        resposta.statusPublicacao as LessonPlan["status"],
      )
        ? (resposta.statusPublicacao as LessonPlan["status"])
        : this.plan.status;

      this.plan.id = resposta.id;
      this.loadedPlanId = resposta.id;
      this.plan.status = statusRetornado;
      statusFinalSalvo = statusRetornado;
      idFinalSalvo = resposta.id;
      this.hasUnsavedChanges = false;
      this.saveCompleted = true;
      this.pdfGenerated = false;
      this.salvarRascunhoNoNavegador();
      this.cdr.markForCheck();

      try {
        await this.dialog.alert(
          this.getSaveSuccessMessage(statusFinalSalvo),
          "Plano salvo",
        );
      } catch (dialogError) {
        console.error("Não foi possível exibir a confirmação de salvamento.", dialogError);
      }

      try {
        await this.navegarParaPerfilProfessor(idFinalSalvo, statusFinalSalvo);
      } catch (navError) {
        console.error("Não foi possível redirecionar para o perfil do professor.", navError);
      }
    } catch (error) {
      console.error("Não foi possível salvar o plano de aula.", error);
      this.saveError = this.getRequestErrorMessage(error);
      this.cdr.markForCheck();
      try {
        await this.dialog.alert(this.saveError, "Não foi possível salvar");
      } catch (dialogError) {
        console.error("Não foi possível exibir o erro de salvamento.", dialogError);
      }
      return;
    } finally {
      this.saving = false;
      this.cdr.markForCheck();
    }
  }

  private getSaveSuccessMessage(status: LessonPlan["status"]): string {
    switch (status) {
      case "PUBLICADO":
        return "As alterações do plano foram salvas e o plano está publicado.";
      case "PENDENTE_MODERACAO":
        return "As alterações do plano foram salvas com sucesso. O status atual é pendente de moderação.";
      case "ARQUIVADO":
        return "As alterações do plano foram salvas com status arquivado.";
      default:
        return "As alterações do plano foram salvas como rascunho.";
    }
  }

  private async navegarParaPerfilProfessor(
    planoSalvoId: number | null,
    planoSalvoStatus: LessonPlan["status"],
  ): Promise<boolean> {
    const extras = {
      state: {
        planoSalvoId,
        planoSalvoStatus,
      },
    };

    if (this.navCtrl) {
      try {
        return await this.navCtrl.navigateForward(["/perfil-professor"], {
          ...extras,
          animated: false,
        });
      } catch (erro) {
        console.error("Falha na navegação via NavController, tentando Router.", erro);
      }
    }

    return this.router.navigate(["/perfil-professor"], extras);
  }

  downloadPlan(): void {
    if (this.downloading || this.saving || this.confirmingSave) {
      return;
    }

    const planoId = this.plan.id;
    if (typeof planoId !== "number" || !Number.isSafeInteger(planoId) || planoId <= 0) {
      this.downloadError = "Salve o plano adaptado antes de baixar o PDF.";
      this.cdr.markForCheck();
      return;
    }

    if (this.hasUnsavedChanges) {
      this.downloadError =
        "Você possui alterações não salvas. Salve o plano antes de baixar o PDF atualizado.";
      this.cdr.markForCheck();
      return;
    }

    this.downloading = true;
    this.downloadError = "";
    this.cdr.markForCheck();

    this.planoAulaService
      .getPlanDownloadUrl(planoId)
      .pipe(
        finalize(() => {
          this.downloading = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (response) => {
          let link: HTMLAnchorElement | undefined;
          try {
            if (!response || response.idPlano !== planoId) {
              this.downloadError = "O servidor retornou o PDF de outro plano de aula.";
              this.pdfGenerated = false;
              this.cdr.markForCheck();
              return;
            }

            const rawUrl = response.urlDownload?.trim();
            if (!rawUrl) {
              this.downloadError = "O servidor não retornou a URL de download do PDF.";
              this.pdfGenerated = false;
              this.cdr.markForCheck();
              return;
            }

            const parsedUrl = new URL(rawUrl, document.baseURI);
            if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
              this.downloadError = "O servidor retornou uma URL de download inválida.";
              this.pdfGenerated = false;
              this.cdr.markForCheck();
              return;
            }

            link = document.createElement("a");
            link.href = rawUrl;
            link.hidden = true;
            document.body.appendChild(link);
            link.click();

            this.pdfGenerated = true;
            this.cdr.markForCheck();
          } catch (error) {
            console.error("Erro ao iniciar o download do PDF:", error);
            this.pdfGenerated = false;
            this.downloadError = "Não foi possível iniciar o download do PDF. Tente novamente.";
            this.cdr.markForCheck();
          } finally {
            link?.remove();
          }
        },
        error: (error: unknown) => {
          console.error("Erro ao solicitar o download do PDF:", error);
          this.pdfGenerated = false;
          this.downloadError = this.getDownloadErrorMessage(error);
          this.cdr.markForCheck();
        },
      });
  }

  private buildPlanRequest(habilidades: HabilidadeBncc[]): PlanoAulaRequest {
    const title = String(this.plan.title ?? "").trim();
    const summary = String(this.plan.summary ?? "").trim();
    const grade = String(this.plan.grade ?? "").trim();
    const duration = String(this.plan.duration ?? "").trim();
    const components = this.plan.curricularComponents
      .map((item) => String(item ?? "").trim())
      .filter(Boolean)
      .join(", ");
    const materials = this.plan.materials.length
      ? this.plan.materials.join("\n")
      : this.plan.availableMaterials.join("\n");
    const methodology = String(this.plan.methodology ?? "").trim();
    const assessment = String(this.plan.assessment ?? "").trim();
    const skillCodes = [
      ...new Set(this.plan.skillCodes.map((code) => String(code ?? "").trim()).filter(Boolean)),
    ];
    const skillsByCode = new Map(habilidades.map((item) => [item.codigo, item.id]));
    for (const detail of this.plan.skillDetails) {
      if (
        !skillsByCode.has(detail.code) &&
        typeof detail.id === "number" &&
        Number.isSafeInteger(detail.id) &&
        detail.id > 0
      ) {
        skillsByCode.set(detail.code, detail.id);
      }
    }
    const selectedSkillIds = skillCodes
      .map((code) => skillsByCode.get(code))
      .filter((id): id is number => typeof id === "number" && Number.isSafeInteger(id) && id > 0);

    if (
      !title ||
      !summary ||
      !grade ||
      !duration ||
      !components ||
      !materials.trim() ||
      !methodology.trim() ||
      !assessment ||
      skillCodes.length === 0 ||
      selectedSkillIds.length !== skillCodes.length
    ) {
      throw new Error(
        "Preencha título, resumo, série, duração, componentes, materiais, metodologia, avaliação e uma habilidade BNCC válida.",
      );
    }

    const activityType = toApiActivityType(this.plan.activityType);
    const teachingStage = this.toTeachingStage(this.plan.teachingStage, grade);
    const originId = this.plan.origin.id;
    const possuiOrigemValida =
      typeof originId === "number" && Number.isSafeInteger(originId) && originId > 0;
    const imageCover =
      this.plan.imageCover && this.plan.imageCover !== "/assets/image/logo.png"
        ? this.plan.imageCover
        : "";

    return {
      titulo: title,
      resumo: summary,
      tipoAtividade: activityType,
      etapaEnsino: teachingStage,
      anosIndicados: grade,
      duracao: duration,
      componentesCurriculares: components,
      materiaisNecessarios: materials,
      metodologia: methodology,
      criteriosAvaliacao: assessment,
      imagemCapa: imageCover,
      habilidadesPlano: selectedSkillIds.map((id) => ({
        habilidade: { id },
      })),
      ...(possuiOrigemValida ? { planoOrigem: { id: originId } } : {}),
      isGeradoIA: true,
      isDerivado: true,
    };
  }

  private toTeachingStage(value: string, grade: string): EtapaEnsino {
    const normalized = `${value} ${grade}`.toLocaleLowerCase("pt-BR");
    if (normalized.includes("infantil")) return "EDUCACAO_INFANTIL";
    if (normalized.includes("médio")) return "ENSINO_MEDIO";
    const year = Number.parseInt(grade, 10);
    if (normalized.includes("iniciais") || (year >= 1 && year <= 5)) {
      return "FUNDAMENTAL_INICIAIS";
    }
    if (normalized.includes("finais") || (year >= 6 && year <= 9)) {
      return "FUNDAMENTAL_FINAIS";
    }
    throw new Error("A etapa de ensino não é compatível com a série selecionada.");
  }

  private getRequestErrorMessage(error: unknown): string {
    if (
      error &&
      typeof error === "object" &&
      "name" in error &&
      (error as { name?: unknown }).name === "TimeoutError"
    ) {
      return "O servidor demorou para responder ao salvamento. Tente novamente.";
    }
    if (error && typeof error === "object" && "error" in error) {
      const body = (error as { error?: { message?: unknown } }).error;
      if (typeof body?.message === "string" && body.message.trim()) {
        return body.message;
      }
    }
    if (error instanceof Error && !("status" in error) && error.message.trim()) {
      return error.message;
    }
    return "Não foi possível salvar o plano. Verifique sua conexão e tente novamente.";
  }

  private getDownloadErrorMessage(error: unknown): string {
    const errObj = error as {
      name?: unknown;
      status?: unknown;
      message?: unknown;
      error?: { name?: unknown; message?: unknown };
    } | null;

    const isTimeout =
      errObj?.name === "TimeoutError" ||
      errObj?.error?.name === "TimeoutError" ||
      errObj?.status === 408 ||
      errObj?.status === 504 ||
      (typeof errObj?.message === "string" &&
        errObj.message.toLowerCase().includes("timeout"));

    if (isTimeout) {
      return "O tempo limite foi atingido ao gerar o PDF. A primeira geração pode demorar mais — tente novamente.";
    }

    if (typeof errObj?.error?.message === "string" && errObj.error.message.trim()) {
      return errObj.error.message.trim();
    }

    if (error instanceof Error && !("status" in error) && error.message.trim()) {
      return error.message.trim();
    }

    return "Não foi possível gerar o PDF do plano. Tente novamente.";
  }
}
