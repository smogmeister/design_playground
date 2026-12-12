import { saveLooks } from "../../../../lib/files";
import { respond } from "../../respond";

export async function PUT(request: Request, { params }: { params: Promise<{ component: string }> }) {
  const { component } = await params;
  return respond(request, (body) => saveLooks(component, body));
}
