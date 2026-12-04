import { describe, expect, it } from "vitest";
import {
  createDefaultLessonPlan,
  normalizeLessonPlan,
  teachingStageForGrade,
  toApiActivityType,
} from "./lesson-plan-adaptation.model";

describe("lesson plan adaptation model", () => {
  it("creates a complete plan with BNCC skill, methodology, evaluation and source lineage without removed fields", () => {
    const plan = createDefaultLessonPlan();

    expect(plan.skillCodes.length).toBeGreaterThan(0);
    expect(plan.methodology).toBeTruthy();
    expect(plan.materials.length).toBeGreaterThan(0);
    expect(plan.assessment).toContain("Rubrica formativa");
    expect(plan.generatedByAI).toBe(true);
    expect(plan.isDerived).toBe(true);
    expect(plan.origin.title).toBeTruthy();
    expect("reason" in plan).toBe(false);
    expect("objective" in plan).toBe(false);
    expect("steps" in plan).toBe(false);
    expect("teacherInstructions" in plan).toBe(false);
  });

  it("migrates plans saved with the previous format and strips removed legacy fields cleanly", () => {
    const plan = normalizeLessonPlan({
      title: "Plano anterior",
      grade: "8º ano",
      skillCode: "EF08CO04",
      activityType: "Atividade colaborativa",
      methodology: "Metodologia preservada da resposta da API",
      reason: "Justificativa legada que deve ser ignorada",
      objective: "Objetivo legado que deve ser ignorado",
      teacherInstructions: "Orientações legadas que devem ser ignoradas",
      steps: [{ title: "Etapa 1", time: "5 min", text: "Texto legado" }],
    });

    expect(plan.title).toBe("Plano anterior");
    expect(plan.skillCodes).toEqual(["EF08CO04"]);
    expect(plan.teachingStage).toBe("Ensino Fundamental — Anos Finais");
    expect(plan.activityType).toBe("Atividade colaborativa");
    expect(plan.status).toBe("RASCUNHO");
    expect(plan.methodology).toBe("Metodologia preservada da resposta da API");
    expect("reason" in plan).toBe(false);
    expect("objective" in plan).toBe(false);
    expect("steps" in plan).toBe(false);
    expect("teacherInstructions" in plan).toBe(false);
  });

  it("maps each school year to the correct education stage", () => {
    expect(
      ["1º ano", "2º ano", "3º ano", "4º ano", "5º ano"].map(
        teachingStageForGrade,
      ),
    ).toEqual(Array(5).fill("Ensino Fundamental — Anos Iniciais"));
    expect(
      ["6º ano", "7º ano", "8º ano", "9º ano"].map(teachingStageForGrade),
    ).toEqual(Array(4).fill("Ensino Fundamental — Anos Finais"));
    expect(
      [
        "1º ano do Ensino Médio",
        "2º ano do Ensino Médio",
        "3º ano do Ensino Médio",
      ].map(teachingStageForGrade),
    ).toEqual(Array(3).fill("Ensino Médio"));
    expect(teachingStageForGrade("3º ano do Ensino Fundamental")).toBe(
      "Ensino Fundamental — Anos Iniciais",
    );
  });

  it.each([
    ["Plano de Aula", "PLANO_AULA"],
    ["Atividade desplugada", "ATIVIDADE_DESPLUGADA"],
    ["Atividade maker", "PROJETO_MAKER"],
    ["Atividade digital", "ATIVIDADE_DIGITAL"],
  ] as const)("maps supported activity type %s to backend enum %s", (label, expected) => {
    expect(toApiActivityType(label)).toBe(expected);
  });

  it("rejects interface activity types that the backend enum does not support", () => {
    expect(() => toApiActivityType("Atividade colaborativa"))
      .toThrow("não é aceito pelo servidor");
    expect(() => toApiActivityType("Atividade híbrida"))
      .toThrow("não é aceito pelo servidor");
  });
});
