# Le site de Ȥrk

Une page faite à la main, sans framework ni service extérieur. Ce que les visiteurs reçoivent est dans `public/`. Ce qui
reste sur le serveur est dans `api/`.

## Mettre en ligne sur Cloudflare (conseillé, gratuit)

Les pages et les images y sont gratuites et sans limite : si le site buzze ou se fait attaquer, il reste en ligne, et tes
autres sites n'ont rien à voir avec lui. Les compteurs restent dans ton compte, chez personne d'autre.

**Mettre le site en ligne**

1. Sur dash.cloudflare.com, crée un compte gratuit.
2. **Workers & Pages** → **Create application** → **Import a repository** → GitHub. Autorise ce dépôt seul (**Only select repositories**).
3. Project name : `zrk` (exactement). Branche : `main`. Build command : vide. Deploy command : `npx wrangler deploy`. Lance.
4. Dans le projet, **Settings** → **Variables and Secrets** → **Add** → type **Secret** → nom `ZRK_SECRET`, valeur : celle de ton
   fichier secret, sans `ZRK_SECRET=`.

**Brancher le domaine**

5. Sur Cloudflare : **Domains** → **Onboard a domain** → `zrk-app.com`, offre **Free**. S'il montre des enregistrements A, AAAA ou CNAME pour `zrk-app.com` ou
   `www`, supprime-les. Il donne deux serveurs de noms.
6. Chez IONOS : roue dentée du domaine → **Serveur de noms** → tes propres serveurs de noms → colle les deux. Si DNSSEC est
   activé chez lui, coupe-le avant. Attends l'e-mail qui dit que le domaine est actif.
7. Dans le projet `zrk` : **Settings** → **Domains & Routes** → **Add** → **Custom domain** → `zrk-app.com`, puis `www.zrk-app.com`.
8. Dans le domaine : **SSL/TLS** → **Edge Certificates** → **Always Use HTTPS**.

Ensuite, chaque changement dans la branche `main` met le site à jour tout seul en une minute ou deux.

L'offre gratuite compte jusqu'à 100 000 appels par jour, soit environ 20 000 visites. Au delà, seuls les compteurs
s'arrêtent jusqu'à minuit UTC ; le site, lui, continue.

## Sur Vercel

1. **vercel.com** → **Add New…** → **Project** → choisis le dépôt.
2. **Root Directory** → **Edit** → `zrk-site`. Ne touche à rien d'autre.
3. **Environment Variables** → colle la ligne `ZRK_SECRET=…` de ton fichier secret (coche *Sensitive*).
4. **Deploy**.
5. **Settings** → **Domains** → ajoute ton adresse, par exemple `zrk.varhex.com`.

Pour des compteurs plus précis : **Storage** → **Create Database** → **Upstash for Redis** (gratuit) → **Connect
Project**, puis **Deployments** → **⋯** → **Redeploy**. Sans cette base, les visites sont comptées par un service de
compteurs publics, sous des noms impossibles à deviner.

Laisse activée l'option **Logs and Source Protection** (Settings → Security) : elle empêche de lire le code du serveur.

Une visite complète demande 62 fichiers (1,8 Mo), une visite rapide 38 (0,7 Mo). L'offre gratuite comprend 1 million de
demandes et 100 Go par mois pour **tout le compte** : environ 16 000 visites complètes ou 26 000 rapides. Au delà, Vercel ne
fait rien payer mais met le compte en pause, donc tes autres sites aussi.

## Sur ton propre hébergement (Pterodactyl, VPS)

`node server.mjs` avec la variable `ZRK_SECRET`. Node 20 ou plus récent, rien à installer. Le port vient de `PORT` ou de
`SERVER_PORT`. Derrière un proxy (Cloudflare, nginx), ajoute `BEHIND_PROXY=1`. Il faut du HTTPS.

## Changer quelque chose

| Quoi | Où |
| --- | --- |
| Les textes | `src/page.html` (français) et `src/en.json` (la traduction de chaque phrase : si une phrase manque, la construction s'arrête et la nomme) |
| Les images de la page anglaise | `src/img/en/` (même nom que l'image française ; sinon c'est la française qui sert) |
| Les nouveautés | `src/news.json` |
| La version, la taille et l'empreinte des fichiers | `src/files.json` |
| L'adresse du site (image de partage) | `src/site.json` |
| Les couleurs et les animations | `src/site.css` |

Puis `node build.mjs` et `node test/check.mjs`. Le numéro de version affiché se met à jour tout seul quand une nouvelle
version sort sur GitHub.

## Sécurité

- Aucun code d'un autre site, aucun cookie pour les visiteurs, aucune donnée personnelle gardée.
- `node test/check.mjs` attaque le site sur ton ordinateur et dit ce qui tient. Avec `CLOUD=http://localhost:8787`, il attaque la
  version Cloudflare lancée par `npx wrangler dev`. `node test/stores.mjs` vérifie les
  compteurs (il faut `redis-server`).
- La valeur de `ZRK_SECRET` ne va jamais dans le dépôt, dans un chat ou dans un e-mail. Pour en refaire une :
  `node secret.mjs`.
