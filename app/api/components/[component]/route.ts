import { copyComponent, deleteComponent, saveComponent } from "../../../../lib/files";
import { respond } from "../../respond";

type Context = { params: Promise<{ component: string }> };

/** Saves the component's name. */
export async function PUT(request: Request, { params }: Context) {
  const { component } = await params;
  return respond(request, (body) => saveComponent(component, body));
}

/** Makes a variation of the component. */
export async function POST(request: Request, { params }: Context) {
  const { component } = await params;
  return respond(request, (body) => copyComponent(component, body));
}

export async function DELETE(request: Request, { params }: Context) {
  const { component } = await params;
  return respond(request, (body) => deleteComponent(component, body));
}
