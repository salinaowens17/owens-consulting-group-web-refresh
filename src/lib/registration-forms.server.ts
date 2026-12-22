import {
  REGISTRATION_FORMS_BUCKET,
  type FormKind,
  type RegistrationForms,
} from "./registration-forms";

// The form records and files are readable only by the server and the admin.
// These helpers expose just the public parts: the current file name, its
// version, and the PDF itself for a fixed form kind.
async function serverClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function fetchRegistrationForms(): Promise<RegistrationForms> {
  const result: RegistrationForms = { online: null, inPerson: null };
  try {
    const client = await serverClient();
    const { data, error } = await client
      .from("registration_forms")
      .select("kind, file_name, updated_at");
    if (error) throw new Error(error.message);
    for (const row of data) {
      const form = { fileName: row.file_name, version: row.updated_at };
      if (row.kind === "online") result.online = form;
      if (row.kind === "in_person") result.inPerson = form;
    }
  } catch (error) {
    console.error("Could not load registration forms", error instanceof Error ? error.message : "");
  }
  return result;
}

export async function fetchRegistrationFormFile(
  kind: FormKind,
): Promise<{ body: ArrayBuffer; fileName: string } | null> {
  try {
    const client = await serverClient();
    const { data: row, error } = await client
      .from("registration_forms")
      .select("file_path, file_name")
      .eq("kind", kind)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return null;
    const { data: blob, error: fileError } = await client.storage
      .from(REGISTRATION_FORMS_BUCKET)
      .download(row.file_path);
    if (fileError || !blob) throw new Error(fileError?.message ?? "missing file");
    return { body: await blob.arrayBuffer(), fileName: row.file_name };
  } catch (error) {
    console.error("Could not load registration form file", error instanceof Error ? error.message : "");
    return null;
  }
}
