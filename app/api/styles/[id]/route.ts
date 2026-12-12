import { deleteStyle, saveStyle } from "../../../../lib/files";
import { respond } from "../../respond";

type Context = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Context) {
  const { id } = await params;
  return respond(request, (body) => saveStyle(id, body));
}

export async function DELETE(request: Request, { params }: Context) {
  const { id } = await params;
  return respond(request, (body) => deleteStyle(id, body));
}
