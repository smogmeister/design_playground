import { saveWorkspace } from "../../../lib/files";
import { respond } from "../respond";

export function PUT(request: Request) {
  return respond(request, saveWorkspace);
}
