import { NonIdealState } from "@acme/ui/shared/non-ideal-state";

export default function Fallback({ error }: { error: Error }) {
  return (
    <NonIdealState
      title={"Something went wrong"}
      description={error.message}
      action={error.stack}
    />
  );
}
