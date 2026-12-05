export type Work = "employee" | "sme" | "self" | "none";

export const WORK_LABEL: Record<Work, string> = {
  employee: "직장인",
  sme: "중소기업 재직",
  self: "자영업",
  none: "소득 없음",
};

export type Profile = {
  age: number;
  salary: number;
  work: Work;
  homeless: boolean;
};
