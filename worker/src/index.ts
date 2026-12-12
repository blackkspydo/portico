import dashboardHtml from "./dashboard.html";
import enrolJs from "./generated/enrol.txt";
import { handle, tick, type Env } from "./handler.ts";
import joinHtml from "./join.html";

export default {
  fetch: (request: Request, env: Env) => handle(request, env, { dashboardHtml, joinHtml, enrolJs }),
  scheduled: (_event: ScheduledController, env: Env, execution: ExecutionContext) => execution.waitUntil(tick(env)),
} satisfies ExportedHandler<Env>;
