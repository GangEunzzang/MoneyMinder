import { useEffect } from "react";

import { useSession } from "@/entities/session/store";
import { useLedger } from "@/entities/transaction/store";
import { resetWithAccount } from "@/entities/unsent/store";

import { BUNDLED_CONTENT } from "../adapter/bundledContent";
import { deviceReference } from "../adapter/deviceGateway";
import { serverAccount, serverReference } from "../adapter/serverGateway";
import { createInvestStore } from "./store";

export const useInvest = createInvestStore({
  server: serverReference,
  device: deviceReference,
  account: serverAccount,
  bundled: BUNDLED_CONTENT,
});

resetWithAccount(useInvest);

export function useInvestSync(allowed = true) {
  const status = useSession((s) => s.status);
  const ledgerReady = useLedger((s) => s.hydrated);

  // 가계부와 내 조건이 복원된 뒤라야 기기 값이 비어 보이지 않는다.
  useEffect(() => {
    if (!ledgerReady) return;

    const show = () => void useInvest.getState().loadDevice();

    if (useInvest.persist.hasHydrated()) return show();

    return useInvest.persist.onFinishHydration(show);
  }, [ledgerReady]);

  // 로그인이 끝났거나 서버가 없다고 판명난 뒤에 불러야 첫 요청이 401 로 떨어지지 않는다.
  useEffect(() => {
    if (!allowed) return;

    if (status === "connected" || status === "offline") {
      void useInvest.getState().load();
    }
  }, [status, allowed]);
}
