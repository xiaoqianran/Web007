import { createRouter } from "@tanstack/react-router";
import { AppErrorComponent } from "@/lib/error-component";
import { routeTree } from "./routeTree.gen";

// Vite injects BASE_URL from `base` in vite.config (e.g. "/Web007/" on Pages).
const basepath = (import.meta.env.BASE_URL || "/").replace(/\/$/, "") || "/";

export function getRouter() {
  return createRouter({
    routeTree,
    defaultErrorComponent: AppErrorComponent,
    defaultPreload: "intent",
    basepath: basepath === "/" ? undefined : basepath,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
