import { useRef, useState } from "react";
import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { Download, Eye, FileText, Trash2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  formLink,
  REGISTRATION_FORMS_BUCKET,
  type FormKind,
} from "@/lib/registration-forms";

const MAX_FILE_BYTES = 20 * 1024 * 1024;

type StoredForm = { filePath: string; fileName: string; updatedAt: string };

export const Route = createFileRoute("/_authenticated/backend")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Backend — Owens Consulting Group, LLC" },
      { name: "description", content: "Manage the course registration forms." },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => {
    const [roleResult, formsResult] = await Promise.all([
      supabase.rpc("has_role", { _user_id: context.user.id, _role: "admin" }),
      supabase.from("registration_forms").select("kind, file_path, file_name, updated_at"),
    ]);
    if (formsResult.error) throw new Error("The registration forms could not be loaded.");
    const forms: Record<FormKind, StoredForm | null> = { online: null, in_person: null };
    for (const row of formsResult.data) {
      if (row.kind === "online" || row.kind === "in_person") {
        forms[row.kind] = {
          filePath: row.file_path,
          fileName: row.file_name,
          updatedAt: row.updated_at,
        };
      }
    }
    return { isAdmin: roleResult.data === true, email: context.user.email ?? "", forms };
  },
  component: BackendPage,
});

function BackendPage() {
  const { isAdmin, email, forms } = Route.useLoaderData();
  const navigate = useNavigate();

  async function handleSignOut() {
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-5 py-4 md:px-8">
          <div className="min-w-0">
            <p className="font-serif text-lg font-semibold text-primary">Owens Consulting Group — Backend</p>
            <p className="truncate text-xs text-muted-foreground">Signed in as {email}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/schedules">View website</Link>
            </Button>
            <Button variant="outline" size="sm" onClick={handleSignOut}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-12 md:px-8">
        {isAdmin ? (
          <>
            <h1 className="font-serif text-3xl font-semibold text-primary md:text-4xl">Registration forms</h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
              These are the forms linked from the Courses & Services, Course Schedules and Resources
              pages. Uploading a new form replaces the current one on the website right away. Removing a
              form hides its buttons until you upload another.
            </p>
            <div className="mt-10 grid gap-8">
              <FormCard kind="online" title="Online Class Registration Form" form={forms.online} />
              <FormCard kind="in_person" title="In-person Class Registration Form" form={forms.in_person} />
            </div>
          </>
        ) : (
          <div className="rounded-2xl border border-border bg-card p-8">
            <h1 className="font-serif text-2xl font-semibold text-primary">This account doesn't have access</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Only the Owens Consulting Group account can manage the registration forms. Sign out and
              sign in again with that Google account.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

function FormCard({ kind, title, form }: { kind: FormKind; title: string; form: StoredForm | null }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const link = form ? formLink(kind, { fileName: form.fileName, version: form.updatedAt }) : null;

  async function handleUpload(file: File) {
    setMessage(null);
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setMessage({ tone: "error", text: "Please choose a PDF file." });
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setMessage({ tone: "error", text: "That file is larger than 20 MB. Please choose a smaller PDF." });
      return;
    }
    setBusy("upload");
    try {
      const safeName = file.name.replace(/[^A-Za-z0-9._-]+/g, "_");
      const filePath = `${kind}/${Date.now()}-${safeName}`;
      const upload = await supabase.storage
        .from(REGISTRATION_FORMS_BUCKET)
        .upload(filePath, file, { contentType: "application/pdf" });
      if (upload.error) throw upload.error;
      const saved = await supabase.from("registration_forms").upsert({
        kind,
        file_path: filePath,
        file_name: file.name,
        updated_at: new Date().toISOString(),
      });
      if (saved.error) {
        await supabase.storage.from(REGISTRATION_FORMS_BUCKET).remove([filePath]);
        throw saved.error;
      }
      if (form) await supabase.storage.from(REGISTRATION_FORMS_BUCKET).remove([form.filePath]);
      setMessage({ tone: "ok", text: "The new form is now live on the website." });
      await router.invalidate();
    } catch {
      setMessage({ tone: "error", text: "The form could not be uploaded. Please try again." });
    } finally {
      setBusy(null);
    }
  }

  async function handleRemove() {
    if (!form) return;
    setMessage(null);
    setBusy("remove");
    try {
      const removed = await supabase.from("registration_forms").delete().eq("kind", kind).select("kind");
      if (removed.error || removed.data.length === 0) throw new Error("not removed");
      await supabase.storage.from(REGISTRATION_FORMS_BUCKET).remove([form.filePath]);
      setMessage({ tone: "ok", text: "The form was removed from the website." });
      await router.invalidate();
    } catch {
      setMessage({ tone: "error", text: "The form could not be removed. Please try again." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      aria-label={title}
      data-testid={`form-card-${kind}`}
      className="overflow-hidden rounded-2xl border border-border bg-card"
    >
      <header className="border-b border-border bg-background px-6 py-5 md:px-8">
        <h2 className="font-serif text-xl font-semibold text-primary md:text-2xl">{title}</h2>
      </header>
      <div className="px-6 py-6 md:px-8">
        {form && link ? (
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-accent/10 text-accent">
              <FileText className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="break-words font-medium text-primary">{form.fileName}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Attached {new Date(form.updatedAt).toLocaleString(undefined, { dateStyle: "long", timeStyle: "short" })}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-sm leading-relaxed text-muted-foreground">
            No form is attached. The buttons for this form are hidden on the website until you upload one.
          </p>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          {form && link && (
            <>
              <Button asChild variant="outline">
                <a href={link.url} target="_blank" rel="noopener noreferrer">
                  <Eye /> Preview
                </a>
              </Button>
              <Button asChild variant="outline">
                <a href={link.url} download={link.fileName}>
                  <Download /> Download
                </a>
              </Button>
            </>
          )}
          <input
            ref={fileInput}
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            aria-label={`Choose a PDF for the ${title}`}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void handleUpload(file);
            }}
          />
          <Button onClick={() => fileInput.current?.click()} disabled={busy !== null}>
            <Upload /> {busy === "upload" ? "Uploading…" : form ? "Upload a new form" : "Upload a form"}
          </Button>
          {form && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" disabled={busy !== null}>
                  <Trash2 /> {busy === "remove" ? "Removing…" : "Remove"}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Remove this form?</AlertDialogTitle>
                  <AlertDialogDescription>
                    "{form.fileName}" will be deleted and its buttons will disappear from the website
                    until you upload another form.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep it</AlertDialogCancel>
                  <AlertDialogAction onClick={() => void handleRemove()}>Remove form</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>

        {message && (
          <p
            role={message.tone === "error" ? "alert" : "status"}
            className={`mt-4 text-sm ${message.tone === "error" ? "text-destructive" : "text-accent"}`}
          >
            {message.text}
          </p>
        )}
      </div>
    </section>
  );
}
