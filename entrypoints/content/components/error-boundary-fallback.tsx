import { NonIdealState } from "@/components/ui/non-ideal-state";

export default function Fallback({ error }: { error: Error }) {
  return (
    <NonIdealState
      title={"Something went wrong"}
      description={error.message}
      action={error.stack}
    />
  );
}
