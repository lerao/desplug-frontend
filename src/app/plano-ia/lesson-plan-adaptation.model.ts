import type { TipoAtividade } from "../services/plano-aula.service";

export interface BnccSkill {
  id?: number;
  code: string;
  title: string;
  description: string;
}

export interface LessonPlan {
  id: number | null;
  status: "RASCUNHO" | "PENDENTE_MODERACAO" | "PUBLICADO" | "ARQUIVADO";
  imageCover: string;
  title: string;
  summary: string;
  grade: string;
  teachingStage: string;
  duration: string;
  activityType: string;
  curricularComponents: string[];
  skillCodes: string[];
  skillDetails: BnccSkill[];
  methodology: string;
  materials: string[];
  availableMaterials: string[];
  classProfile: string;
  teacherInstructions: string;
  assessment: string;
  generatedByAI: boolean;
  isDerived: boolean;
  adaptationContextId: number | null;
  origin: {
    id: number | null;
    title: string;
    author: string;
  };
}

export function createDefaultLessonPlan(): LessonPlan {
  return {
    id: null,
    status: "RASCUNHO",
    imageCover: "/assets/image/logo.png",
    title: "Missão Algoritmo: caminhos e comandos sem telas",
    summary:
      "Atividade desplugada criada com base no contexto da turma e nos materiais disponíveis.",
    grade: "6º ano",
    teachingStage: "Ensino Fundamental — Anos Finais",
    duration: "45 minutos",
    activityType: "Atividade desplugada",
    curricularComponents: ["Computação"],
    skillCodes: ["EF06CO01"],
    skillDetails: [],
    methodology:
      "Organize a turma em grupos de quatro estudantes para construir o percurso, criar comandos em cartões, testar as sequências entre grupos, depurar falhas e realizar uma síntese coletiva.",
    materials: [
      "Papelão",
      "Tampinhas",
      "Barbante",
      "Cartões de papel",
      "Canetas coloridas",
      "Fita adesiva",
    ],
    availableMaterials: [
      "Papelão",
      "Tampinhas",
      "Barbante",
      "Cartões de papel",
      "Canetas coloridas",
      "Fita adesiva",
    ],
    classProfile:
      "Turma do 6º ano organizada em grupos de quatro estudantes, com interesse por desafios e jogos de percurso.",
    teacherInstructions:
      "Priorizar a colaboração, o teste entre grupos e a revisão das instruções.",
    assessment:
      "Rubrica formativa: sequência lógica (constrói instruções em ordem e chega ao destino); depuração (identifica e corrige falhas); colaboração (participa e considera as contribuições do grupo). Registre evidências durante os testes e a síntese.",
    generatedByAI: true,
    isDerived: true,
    adaptationContextId: null,
    origin: {
      id: null,
      title: "Introdução ao Pensamento Computacional",
      author: "Prof. Carlos Henrique",
    },
  };
}

export function normalizeLessonPlan(value: unknown): LessonPlan {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("O plano salvo não possui um formato válido.");
  }

  const stored = value as Partial<LessonPlan> & { skillCode?: string };
  const defaults = createDefaultLessonPlan();
  const skillCodes =
    Array.isArray(stored.skillCodes) && stored.skillCodes.length > 0
      ? stored.skillCodes.filter(
          (code): code is string => typeof code === "string",
        )
      : typeof stored.skillCode === "string"
        ? [stored.skillCode]
        : defaults.skillCodes;
  const validSkillCodes =
    skillCodes.length > 0 ? skillCodes : defaults.skillCodes;
  const activityType =
    typeof stored.activityType === "string"
      ? stored.activityType
      : defaults.activityType;
  const allowedStatuses = [
    "RASCUNHO",
    "PENDENTE_MODERACAO",
    "PUBLICADO",
    "ARQUIVADO",
  ] as const;
  const status =
    stored.status && allowedStatuses.includes(stored.status)
      ? stored.status
      : defaults.status;
  const grade = typeof stored.grade === "string" ? stored.grade : defaults.grade;

  return {
    id:
      typeof stored.id === "number" && Number.isSafeInteger(stored.id) && stored.id > 0
        ? stored.id
        : null,
    status,
    imageCover:
      typeof stored.imageCover === "string" && stored.imageCover.trim()
        ? stored.imageCover
        : defaults.imageCover,
    title: typeof stored.title === "string" ? stored.title : defaults.title,
    summary: typeof stored.summary === "string" ? stored.summary : defaults.summary,
    grade,
    teachingStage:
      typeof stored.teachingStage === "string"
        ? stored.teachingStage
        : teachingStageForGrade(grade),
    duration:
      typeof stored.duration === "string" ? stored.duration : defaults.duration,
    activityType,
    curricularComponents: Array.isArray(stored.curricularComponents)
      ? stored.curricularComponents
      : defaults.curricularComponents,
    skillCodes: validSkillCodes,
    skillDetails: Array.isArray(stored.skillDetails)
      ? stored.skillDetails
          .filter(
            (skill): skill is BnccSkill =>
              !!skill &&
              typeof skill.code === "string" &&
              typeof skill.title === "string" &&
              typeof skill.description === "string",
          )
          .map((skill) => ({
            ...(typeof skill.id === "number" &&
            Number.isSafeInteger(skill.id) &&
            skill.id > 0
              ? { id: skill.id }
              : {}),
            code: skill.code,
            title: skill.title,
            description: skill.description,
          }))
      : defaults.skillDetails,
    methodology:
      typeof stored.methodology === "string"
        ? stored.methodology
        : defaults.methodology,
    materials: Array.isArray(stored.materials)
      ? stored.materials
      : defaults.materials,
    availableMaterials: Array.isArray(stored.availableMaterials)
      ? stored.availableMaterials
      : defaults.availableMaterials,
    classProfile:
      typeof stored.classProfile === "string"
        ? stored.classProfile
        : defaults.classProfile,
    teacherInstructions:
      typeof stored.teacherInstructions === "string"
        ? stored.teacherInstructions
        : defaults.teacherInstructions,
    assessment:
      typeof stored.assessment === "string"
        ? stored.assessment
        : defaults.assessment,
    generatedByAI:
      typeof stored.generatedByAI === "boolean"
        ? stored.generatedByAI
        : defaults.generatedByAI,
    isDerived:
      typeof stored.isDerived === "boolean"
        ? stored.isDerived
        : defaults.isDerived,
    adaptationContextId:
      typeof stored.adaptationContextId === "number" &&
      Number.isSafeInteger(stored.adaptationContextId) &&
      stored.adaptationContextId > 0
        ? stored.adaptationContextId
        : null,
    origin: { ...defaults.origin, ...stored.origin },
  };
}

export function teachingStageForGrade(grade: string): string {
  if (grade.toLocaleLowerCase("pt-BR").includes("ensino médio")) {
    return "Ensino Médio";
  }
  const year = Number.parseInt(grade, 10);
  if (year >= 1 && year <= 5) return "Ensino Fundamental — Anos Iniciais";
  if (year >= 6 && year <= 9) return "Ensino Fundamental — Anos Finais";
  return "Educação Infantil";
}

export function toApiActivityType(value: string): TipoAtividade {
  const normalized = String(value ?? "").trim().toLocaleLowerCase("pt-BR");
  const values: Record<string, TipoAtividade> = {
    "plano de aula": "PLANO_AULA",
    "atividade desplugada": "ATIVIDADE_DESPLUGADA",
    desplugada: "ATIVIDADE_DESPLUGADA",
    "atividade maker": "PROJETO_MAKER",
    maker: "PROJETO_MAKER",
    "projeto maker": "PROJETO_MAKER",
    "atividade digital": "ATIVIDADE_DIGITAL",
    digital: "ATIVIDADE_DIGITAL",
  };
  const activityType = values[normalized];
  if (!activityType) {
    throw new Error(
      `O tipo de atividade “${String(value ?? "").trim() || "não informado"}” não é aceito pelo servidor. Selecione Plano de Aula, Desplugada, Maker ou Digital.`
    );
  }
  return activityType;
}
