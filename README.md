# Wire Pull Chart

Field app for Sweetwater Integration pull schedules and cable test reports.

1. Build the chart from the drawing set in the Wire Pull Chart Builder in Claude.
2. Review and approve it there, then press **Push to field app**. That opens `/import` here with the chart.
3. Enter the admin key and a tech PIN. The project goes live at `/p/<project-name>`.
4. Techs open the link, enter the PIN once, and mark Pulled, Terminated, Pass/Fail, dates, names and notes. It works offline and syncs when there's signal.

Pushing the same project again updates its cable list and keeps everything the techs already entered.

## Setup
- Vercel Blob store connected to the project (`BLOB_READ_WRITE_TOKEN`).
- `ADMIN_KEY`: the key PMs use to push projects and see the job list.
- `TOKEN_SECRET`: random string used to sign tech sessions.

Static pages live in `public/`, API routes in `api/`, shared storage code in `lib/store.js`.
