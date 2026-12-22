import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  REGISTRATION_FORMS_BUCKET,
  type FormKind,
  type RegistrationForms,
} from "./registration-forms";

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export async function fetchRegistrationForms(): Promise<RegistrationForms> {
  const result: RegistrationForms = { online: null, inPerson: null };
  const { data, error } = await publicClient()
    .from("registration_forms")
    .select("kind, file_name, updated_at");
  if (error) {
    console.error("Could not load registration forms", error.message);
    return result;
  }
  for (const row of data) {
    const form = { fileName: row.file_name, version: row.updated_at };
    if (row.kind === "online") result.online = form;
    if (row.kind === "in_person") result.inPerson = form;
  }
  return result;
}

export async function fetchRegistrationFormFile(
  kind: FormKind,
): Promise<{ body: ArrayBuffer; fileName: string } | null> {
  const client = publicClient();
  const { data: row, error } = await client
    .from("registration_forms")
    .select("file_path, file_name")
    .eq("kind", kind)
    .maybeSingle();
  if (error) console.error("Could not load registration form", error.message);
  if (!row) return null;
  const { data: blob, error: fileError } = await client.storage
    .from(REGISTRATION_FORMS_BUCKET)
    .download(row.file_path);
  if (fileError || !blob) {
    console.error("Could not load registration form file", fileError?.message);
    return null;
  }
  return { body: await blob.arrayBuffer(), fileName: row.file_name };
}
