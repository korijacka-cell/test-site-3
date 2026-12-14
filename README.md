# Stitchboard: concept demo for Bud's Embroidery

Static multi-page site. No build step. Jobs save in the visitor's browser (localStorage) so the demo runs anywhere.

Pages: index.html (job board) · order.html (work order) · studio.html (3D mockups) · job.html (job ticket) · proof.html (customer proof + invoice) · shop.html (shop floor) · proposal.html (pitch)

3D garments: models/*.glb are sculpted meshes in inches (glTF binary). models/*.glb.js carry the same data for hosts that can't serve .glb.

Deploy to Netlify: drag this folder onto the project's Deploys page (app.netlify.com/projects/stitchboard-buds-demo/deploys), or run `netlify deploy --prod --dir .`

Going live on Supabase: run supabase/schema.sql, then replace the Adapter object at the top of js/store.js with Supabase reads/writes. Nothing else touches storage.
