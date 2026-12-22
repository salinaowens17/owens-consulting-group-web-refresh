// Course registration forms.
// The current online and in-person PDFs are managed on the /backend page and
// stored in Lovable Cloud. Pages read them through getRegistrationForms().

export type FormKind = "online" | "in_person";

export const FORM_KINDS: readonly FormKind[] = ["online", "in_person"];

export const REGISTRATION_FORMS_BUCKET = "registration-forms";

export type RegistrationForm = {
  fileName: string;
  /** Changes whenever the form is replaced, so browsers fetch the new file. */
  version: string;
};

export type RegistrationForms = {
  online: RegistrationForm | null;
  inPerson: RegistrationForm | null;
};

export type FormLink = { url: string; fileName: string };

export function isFormKind(value: unknown): value is FormKind {
  return value === "online" || value === "in_person";
}

/** Link to the current form, or null when no form is attached. */
export function formLink(kind: FormKind, form: RegistrationForm | null): FormLink | null {
  if (!form) return null;
  return {
    url: `/api/public/registration-form/${kind}?v=${encodeURIComponent(form.version)}`,
    fileName: form.fileName,
  };
}
