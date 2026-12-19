import { WebinarForm } from "@/components/WebinarForm";
import { hookBaseUrl } from "@/lib/admin-urls";
import { appUrl } from "@/lib/settings";
import { valuesFromWebinar } from "@/lib/webinar-form";

export default async function NovoWebinar() {
  return (
    <>
      <h2>Novo webinário</h2>
      <WebinarForm id={null} initial={valuesFromWebinar()} hookUrl={await hookBaseUrl()} appUrl={await appUrl()} />
    </>
  );
}
