# Pluck: browser extension downloader

Chrome Web Store, Edge Add-ons aur Firefox Add-ons ke extensions ko CRX, XPI ya ZIP file mein download karne ki website. Install karne se pehle permissions aur source code bhi dekh sakte hain.

## Chalana

Node.js 20.9+ aur PostgreSQL chahiye.

```bash
npm install
# .env mein apna database daalein:
# DATABASE_URL=postgresql://user:password@localhost:5432/dbname
npx drizzle-kit push     # tables banata hai
npm run dev              # http://localhost:3000
```

`drizzle.config.json` mein bhi database ka address likha hai. Production database par `push` chalane se pehle use badal lein.

Production ke liye:

```bash
npm run build
npm run start
```

| Variable       | Zaroori | Kaam                                                                             |
| -------------- | ------- | -------------------------------------------------------------------------------- |
| `DATABASE_URL` | Haan    | PostgreSQL ka address                                                            |
| `SITE_URL`     | Nahi    | Aapka domain, jaise `https://example.com`. Sitemap aur canonical links ke liye   |

## Download kaise hota hai

1. `src/lib/stores.ts` pasted link se store aur extension ID nikalta hai.
2. `src/server/http.ts` store ke server se file laata hai. Sirf allowed store domains par request jaati hai, aur download beech mein kate to wahin se resume hota hai.
3. `src/server/crx.ts` CRX ka signature check karta hai. Firefox file ka SHA-256 Mozilla ke checksum se milaya jaata hai. File badli hui ho to download nahi milta.
4. ZIP ke liye CRX ka signature header hata diya jaata hai. Baaki bytes same rehte hain.

5. Site kisi iframe mein khuli ho (jaise hosting ka preview) to browser download chupchaap rok sakta hai. `src/components/downloads.tsx` ye pehchaan kar file nayi tab se save karta hai. Apne domain par iski zaroorat nahi padti.

Extension files server par save nahi hoti. Woh thodi der memory mein rehti hain. Database mein sirf listing, har version ki permissions aur download count jaata hai.

## Kya kahan badlein

| Badalna ho                            | File                                                |
| ------------------------------------- | --------------------------------------------------- |
| Site ka naam aur description          | `src/lib/site.ts`                                   |
| Colours                               | `src/app/globals.css` (upar `@theme`)               |
| Home page ke 12 extensions            | `src/lib/picks.ts`                                  |
| Permissions ki aasan bhasha           | `src/lib/access.ts`                                 |
| Error messages                        | `src/lib/problems.ts`                               |
| Ek minute mein kitni requests         | `src/server/limits.ts`                              |
| Store ka page badle aur data na aaye  | `src/server/chrome.ts`, `edge.ts` ya `firefox.ts`   |
| Database tables                       | `src/db/schema.ts`, phir `npx drizzle-kit push`     |

## API

```
GET  /api/download/{chrome|edge|firefox}/{id}             original CRX ya XPI
GET  /api/download/{store}/{id}?format=zip                ZIP
GET  /api/download/firefox/{slug}?v=1.2.3                 purana version (sirf Firefox)
GET  /api/lookup?q={link ya ID}                           extension ki details
GET  /api/file/{store}/{id}?path=manifest.json            package ki ek file
GET  /api/code/{store}/{id}?q=fetch(                      code mein search
POST /api/bulk     item=chrome/{id} (kai baar), format    sab ek ZIP mein
```

Shortcut: kisi bhi store link ke aage apni site ka address laga dein, jaise `example.com/https://chromewebstore.google.com/detail/...`.
