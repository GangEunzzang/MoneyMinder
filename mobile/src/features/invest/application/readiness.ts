import { create } from "zustand";
import { persist } from "zustand/middleware";

import { resetWithAccount } from "@/entities/unsent/store";
import { persistStorage } from "@/shared/lib/storage";

export type Debt = "none" | "has";

type State = {
  /** 생활비를 사용자가 확인했는지. 가계부 평균이 실제와 다를 수 있어 한 번 보게 한다. */
  expenseChecked: boolean;
  debt: Debt | null;
  checkExpense: () => void;
  setDebt: (debt: Debt) => void;
};

export const useReadiness = create<State>()(
  persist(
    (set) => ({
      expenseChecked: false,
      debt: null,
      checkExpense: () => set({ expenseChecked: true }),
      setDebt: (debt) => set({ debt }),
    }),
    { name: "moneyminder.invest-ready.v1", storage: persistStorage },
  ),
);

resetWithAccount(useReadiness);
