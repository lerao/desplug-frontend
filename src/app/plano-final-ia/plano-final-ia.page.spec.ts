import { ComponentFixture, TestBed } from "@angular/core/testing";
import { RouterTestingModule } from "@angular/router/testing";
import { IonicModule } from "@ionic/angular/lazy";
import { beforeEach, describe, expect, it } from "vitest";
import { PlanoFinalIaPage } from "./plano-final-ia.page";

describe("PlanoFinalIaPage", () => {
  let component: PlanoFinalIaPage;
  let fixture: ComponentFixture<PlanoFinalIaPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [PlanoFinalIaPage],
      imports: [
        IonicModule.forRoot(),
        RouterTestingModule,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PlanoFinalIaPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("does not render removed adaptation sections and preserves methodology and assessment", () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? "";
    expect(text).not.toContain("Justificativa");
    expect(text).not.toContain("Objetivo de aprendizagem");
    expect(text).not.toContain("passo a passo");
    expect(text).toContain("Metodologia");
    expect(text).toContain("Critérios de avaliação");
  });
});
