import { createFileRoute } from "@tanstack/react-router";
import { RunnerGame } from "@/components/RunnerGame";

export const Route = createFileRoute("/")({
  component: Home,
  head: () => ({
    meta: [
      { title: "Banana Bolt" },
      {
        name: "description",
        content: "Endless jungle run. Jump the logs, slide the vines, and chain bananas as the canopy closes in.",
      },
    ],
  }),
});

function Home() {
  return <RunnerGame />;
}
