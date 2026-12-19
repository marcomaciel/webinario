import { getSetting, SETTING_KEYS } from "@/lib/settings";
import { hookBaseUrl } from "@/lib/admin-urls";
import { SettingsForm } from "./SettingsForm";

export default async function Configuracoes() {
  const values = {
    linkFieldId: (await getSetting(SETTING_KEYS.linkFieldId)) ?? "",
    appUrl: (await getSetting(SETTING_KEYS.appUrl)) ?? "",
    alertEmail: (await getSetting(SETTING_KEYS.alertEmail)) ?? "",
  };
  const env = {
    "Token da Leadlovers (LEADLOVERS_TOKEN)": !!process.env.LEADLOVERS_TOKEN,
    "Segredo do HttpPost (LEADLOVERS_HOOK_SECRET)": !!process.env.LEADLOVERS_HOOK_SECRET,
    "SMTP para alertas (SMTP_HOST)": !!process.env.SMTP_HOST,
  };
  return (
    <>
      <h2>Configurações</h2>
      <fieldset>
        <legend>Variáveis de ambiente (definidas no servidor, não aqui)</legend>
        <ul>
          {Object.entries(env).map(([k, ok]) => (
            <li key={k}>{ok ? "✓" : "✗"} {k}</li>
          ))}
        </ul>
        <p className="hint">URL base do HttpPost (complete com ?webinar=slug):</p>
        <code style={{ wordBreak: "break-all" }}>{await hookBaseUrl()}</code>
      </fieldset>
      <SettingsForm values={values} />
    </>
  );
}
