import { createFileRoute } from "@tanstack/react-router";
import { isFormKind } from "@/lib/registration-forms";

// Serves the current registration form PDF. The forms are public documents.
export const Route = createFileRoute("/api/public/registration-form/$kind")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const kind = params.kind;
        if (!isFormKind(kind)) return new Response("Not found", { status: 404 });
        const { fetchRegistrationFormFile } = await import("@/lib/registration-forms.server");
        const file = await fetchRegistrationFormFile(kind);
        if (!file) return new Response("This form is not available right now.", { status: 404 });
        const download = new URL(request.url).searchParams.get("download") === "1";
        const asciiName = file.fileName.replace(/[^\x20-\x7E]|["\\]/g, "_");
        return new Response(file.body, {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
            "Cache-Control": "public, max-age=300",
            "X-Robots-Tag": "noindex",
          },
        });
      },
    },
  },
});
