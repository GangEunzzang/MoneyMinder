import { useEffect } from "react";

import { useSession } from "@/entities/session/store";

import { deviceReference } from "../adapter/deviceGateway";
import { serverAccount, serverReference } from "../adapter/serverGateway";
import { createInvestStore } from "./store";

export const useInvest = createInvestStore({
  server: serverReference,
  device: deviceReference,
  account: serverAccount,
});

/** 로그인이 끝났거나 서버가 없다고 판명난 뒤에 불러야 첫 요청이 401 로 떨어지지 않는다. */
export function useInvestSync() {
  const status = useSession((s) => s.status);

  useEffect(() => {
    if (status === "connected" || status === "offline") {
      void useInvest.getState().load();
    }
  }, [status]);
}
