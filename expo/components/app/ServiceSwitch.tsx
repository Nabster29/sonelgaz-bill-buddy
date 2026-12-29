import { Segmented } from "@/components/app/ui";
import { useI18n } from "@/lib/app/i18n";
import { setService, useService } from "@/lib/app/service";

/** Electricity and gas, or water: the same choice on every screen that works on a bill. */
export function ServiceSwitch() {
  const { t } = useI18n();
  const service = useService();
  return (
    <Segmented
      options={[
        { label: t("serviceEnergy"), value: "energy" },
        { label: t("water"), value: "water" },
      ]}
      value={service}
      onChange={setService}
    />
  );
}
