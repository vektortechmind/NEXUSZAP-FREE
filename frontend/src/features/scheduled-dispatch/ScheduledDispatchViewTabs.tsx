import { History, Send } from "lucide-react";
import { Tabs } from "../../components/ui/Tabs";

type ScheduledDispatchView = "composer" | "history";

type Props = { activeView: ScheduledDispatchView; onChange: (view: ScheduledDispatchView) => void };

export function ScheduledDispatchViewTabs({ activeView, onChange }: Props) {
  return (
    <Tabs
      ariaLabel="Visualizacao dos disparos"
      value={activeView}
      onChange={(value) => {
        if (value === "composer") onChange("composer");
        else onChange("history");
      }}
      items={[
        {
          value: "composer",
          label: "Envios",
          icon: <Send size={16} aria-hidden="true" />,
        },
        {
          value: "history",
          label: "Historico",
          icon: <History size={16} aria-hidden="true" />,
        },
      ]}
    />
  );
}
