# Manhal Academy website

Somali-first public website, Supabase student registration, and role-based portal for Manhal Academy.

## Local preview

Run `node node_modules/vite/bin/vite.js --host 127.0.0.1` from this folder. Run `node node_modules/vite/bin/vite.js build` to create the production output in `dist`. The `file:///` page is useful for checking the layout, while registration and sign-in need the Vite server or a deployed site so the environment settings can load.

## Supabase setup

The project uses the existing VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY settings. The publishable key is intended for the browser; never add a service-role key to VITE_ variables or frontend code.

Before using registration or portals, apply supabase/migrations/20261125_portal_security.sql to the Supabase project. Run it from the Supabase Dashboard SQL Editor with a project-owner account; the academy manager's website role cannot apply database migrations. It preserves inserts into student_registrations, maps the registration form to the existing database fields, makes obsolete legacy columns optional, adds a unique application reference, restricts anonymous access to insert-only, adds group/material tables, and records sensitive review actions in an audit table. The migration also installs the audited registration-review function used by the manager and admin portals.

If the security migration was applied before December 7, 2026 and registration still fails with a `23502` not-null error, also apply `supabase/migrations/20261207_registration_legacy_columns.sql` to make the obsolete `education_department` and `accept_rules` columns optional and reload the PostgREST schema cache.

Trusted administrators must assign the app_metadata.role claim in Supabase Auth. Supported values are student, teacher, manager, and admin. Create student accounts through the trusted Supabase admin workflow, assign their role, then use the admin portal to link their account to a registration. The browser cannot grant roles or use the service-role key.

## Supplied content

- logo manhal.jpeg is the academy logo.
- soo dhawaynta culimada.mp4 and warbixinta academyda.mp4 remain at their existing project paths; players use native controls and do not autoplay.
- public/assets/docs/Xeerka_Ardayda_Manhal_Academy.pdf is the supplied student-rules file.
- public/assets/docs/Manhal_Academy_Macluumaadka.pdf is the supplied academy-information file.

## Owner setup still needed

No payment provider, fee, currency, refund policy, or outgoing email service was configured in the project. The Somali academy information paper is available from the registration page and at public/assets/docs/Manhal_Academy_Macluumaadka.pdf. The site states the provider gap clearly and does not show a checkout or claim that email was sent. Configure approved terms and server-side credentials before enabling payment or email delivery.

Admin account roles are managed in Supabase Auth, and public page copy remains in the website files until a trusted content-management endpoint is configured.
