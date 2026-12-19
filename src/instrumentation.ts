import type { Instrumentation } from "next";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { boot } = await import("./server/boot");
    await boot();
  }
}

/** Qualquer erro em página, rota ou ação vira alerta (com deduplicação). */
export const onRequestError: Instrumentation.onRequestError = async (err, request) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { raiseAlert, errorText } = await import("./lib/alerts");
  await raiseAlert(
    `request:${request.method}:${request.path.split("?")[0]}`,
    `Erro em ${request.method} ${request.path.split("?")[0]}`,
    errorText(err),
  );
};
