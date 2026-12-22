import { createServerFn } from "@tanstack/react-start";
import { fetchRegistrationForms } from "./registration-forms.server";

/** The registration forms currently attached to the site (public). */
export const getRegistrationForms = createServerFn({ method: "GET" }).handler(async () =>
  fetchRegistrationForms(),
);
