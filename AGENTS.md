# Project rules

- Declare shared favicon links in the root route and serve square, logo-derived icon files from public/ so all pages share a crawlable site identity.
- Derive sitemap URLs from required route staticData.sitemap decisions using the versioned helper; omit lastmod without authoritative page-specific timestamps to keep discovery accurate.
- Keep page-specific search and social metadata on leaf routes and shared defaults on the root to avoid conflicting descriptions.
- Generate Course JSON-LD from the displayed course catalog so search markup stays consistent with page content; do not add FAQPage solely for SEO.
- Registration form PDFs live in Lovable Cloud storage (private bucket) with one `registration_forms` row per kind; only the server (service client in `registration-forms.server.ts`) and admins can read them directly; pages read them via `getRegistrationForms` and link to `/api/public/registration-form/$kind`, never to files in public/, so the /backend page can change them without a deploy.