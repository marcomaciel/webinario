import { appUrl } from "./settings";

export async function hookBaseUrl(): Promise<string> {
  const secret = process.env.LEADLOVERS_HOOK_SECRET || "DEFINA_LEADLOVERS_HOOK_SECRET";
  return `${await appUrl()}/api/hooks/leadlovers/${secret}`;
}
