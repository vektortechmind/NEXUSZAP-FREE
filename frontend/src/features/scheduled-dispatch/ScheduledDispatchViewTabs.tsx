import { Button } from "../../components/ui/Button";

type ScheduledDispatchView = "composer" | "history";

type Props = { activeView: ScheduledDispatchView; onChange: (view: ScheduledDispatchView) => void };

export function ScheduledDispatchViewTabs({ activeView, onChange }: Props) {
  return <div className="grid gap-3 sm:grid-cols-2 xl:max-w-md">
    <Button variant={activeView === "composer" ? "primary" : "secondary"} onClick={() => onChange("composer")}>Envios</Button>
    <Button variant={activeView === "history" ? "primary" : "secondary"} onClick={() => onChange("history")}>Historico</Button>
  </div>;
}
