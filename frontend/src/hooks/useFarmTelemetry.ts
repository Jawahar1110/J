import { io, Socket } from "socket.io-client";
import { useEffect } from "react";

import { apiBase } from "../lib/api";

export function useFarmTelemetry(
  farmId: string | undefined,
  token: string | null,
  handlers: {
    onTelemetry(payload: Record<string, unknown>): void;
    onAlert(payload: Record<string, unknown>): void;
  }
) {
  useEffect(() => {
    if (!farmId || !token) return;
    const socket: Socket = io(apiBase, {
      transports: ["websocket"],
    });

    socket.emit("farm:subscribe", { farmId, token });
    socket.emit("user:subscribe", { token });

    socket.on("farm:telemetry", handlers.onTelemetry);
    socket.on("alert:new", handlers.onAlert);

    return () => {
      socket.off("farm:telemetry");
      socket.off("alert:new");
      socket.disconnect();
    };
    // deliberate: handlers stabilized by Dashboard useCallback wrappers
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [farmId, token]);
}
