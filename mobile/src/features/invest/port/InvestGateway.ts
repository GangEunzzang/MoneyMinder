import type { Market } from "../model/market";
import type { Plan } from "../model/plan";
import type { Policy } from "../model/policy";
import type { InvestType, ProductSummary } from "../model/product";
import type { Profile } from "../model/profile";
import type { Surplus } from "../model/surplus";

/** 용어 · 기준값 · 문구 · 묶음. 받은 그대로라 모양이 틀릴 수 있다. 쓰기 전에 resolveContent 로 거른다. */
export type ContentAnswer = { version: string | null; document: unknown };

/** 읽기만 하는 기준 정보. 서버와 기기 안 자료 두 군데서 같은 모양으로 낸다. */
export interface InvestReference {
  surplus(): Promise<Surplus>;
  products(): Promise<ProductSummary[]>;
  product(id: string): Promise<InvestType | null>;
  policy(code: string, profile: Profile | null): Promise<Policy>;
  market(): Promise<Market>;
  content(): Promise<ContentAnswer>;
  /** 바뀐 게 없으면 내려받지 않으려고 먼저 묻는다. 모르면 null. */
  contentVersion(): Promise<string | null>;
}

/** 내 조건과 계획을 계정에 맡긴다. */
export interface InvestAccount {
  profile(): Promise<Profile | null>;
  /** 고친 칸만 바꾼다. ageYear 는 만 나이를 센 해. */
  saveProfile(
    fields: (keyof Profile)[],
    profile: Profile,
    ageYear: number,
  ): Promise<Profile>;
  plan(): Promise<Plan>;
  /** 고친 칸만 바꾼다. */
  savePlan(fields: (keyof Plan)[], plan: Plan): Promise<Plan>;
}
