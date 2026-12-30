# THE CORD: going live on Vercel (no other service needed)

Everything runs on Vercel: the site, the blog storage (Vercel Blob) and the client's private login.

## 1. Deploy
- Unzip, open a terminal in the folder, run `npx vercel` once to link a project, then `npx vercel --prod`.
- Or drag the folder onto vercel.com/new. Framework: **Other**. No build command.

## 2. Create storage
1. In your Vercel project open **Storage > Create > Blob**.
2. Choose **Private** access when asked. (Drafts and images must not be public.)
3. Connect it to the project. Vercel adds `BLOB_READ_WRITE_TOKEN` automatically.

## 3. Set the client's login (Project > Settings > Environment Variables)
| Name | Value |
|---|---|
| `ADMIN_EMAIL` | the client's email |
| `ADMIN_PASSWORD` | a strong password (16+ characters) |
| `SESSION_SECRET` | optional. Leave unset and the site derives a safe one from the storage token |

Add them for **Production**, then **redeploy** (Deployments > ... > Redeploy).

## 4. Check it
- The home page shows 3 blogs and a "View all blogs" button.
- Open `yoursite/#admin` (or the small "Admin" link in the footer) and sign in.
- Write a blog, add a cover image, press Publish. Open the site in a private window to confirm the public sees it, and that `/#admin` asks for the login.

## Notes
- The four starter blogs appear until the client changes the blog list for the first time.
- Only the person with the email and password can write. Everyone else can only read published blogs. The server checks this on every save.
- To change the password, edit `ADMIN_PASSWORD` and redeploy. All old sessions expire after 7 days.
- Images are shrunk in the browser before upload (3.5 MB hard limit).
- Blog links look like `#blog-name`. Real `/blogs/name` URLs, a sitemap and per-page SEO need the Next.js version.
- Please confirm the starter blog titles and text with the client; they came from WhatsApp link previews.
