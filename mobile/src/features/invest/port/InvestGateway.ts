import type { Market } from "../model/market";
import type { Plan } from "../model/plan";
import type { Policy } from "../model/policy";
import type { InvestType, ProductSummary } from "../model/product";
import type { Profile } from "../model/profile";
import type { Surplus } from "../model/surplus";

/** 읽기만 하는 기준 정보. 서버와 기기 안 자료 두 군데서 같은 모양으로 낸다. */
export interface InvestReference {
  surplus(): Promise<Surplus>;
  products(): Promise<ProductSummary[]>;
  product(id: string): Promise<InvestType | null>;
  policy(code: string, profile: Profile | null): Promise<Policy>;
  market(): Promise<Market>;
}

/** 내 조건과 계획을 계정에 맡긴다. */
export interface InvestAccount {
  profile(): Promise<Profile | null>;
  saveProfile(profile: Profile): Promise<Profile>;
  plan(): Promise<Plan>;
  savePlan(plan: Plan): Promise<Plan>;
}
