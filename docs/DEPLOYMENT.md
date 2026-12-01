# Héberger SafeRoad

Pour une installation d’équipe, hébergez l’interface React et l’API sur une VM Linux accessible par VPN. Placez PostgreSQL sur un réseau privé. Le poste de détection reste près des caméras et le worker d’entraînement près du GPU. Ces deux processus envoient leurs données à l’API en HTTPS.

## Réseau et stockage

| Composant | Accès et persistance |
|---|---|
| Passerelle HTTPS | Les postes autorisés accèdent à un seul domaine. La passerelle sert l’interface et transmet `/api/*`, dont la WebSocket `/api/live`, ainsi que `/media/*` à FastAPI. |
| API | Écoute sur le port 8000 de la boucle locale de la VM. Conservez les clips dans `/data/media` et les jeux de données et modèles dans `/data/training`, sur des volumes chiffrés. |
| PostgreSQL | Base managée sur sous-réseau privé, port 5432 ouvert à l’API et au poste d’administration autorisé. Activez le chiffrement du stockage et des sauvegardes. |
| Détecteur et worker | Fournissez leur clé `AI_API_KEY` via le gestionnaire de secrets. Limitez leurs accès réseau aux caméras nécessaires et à l’API. |

Les clips sous `/media` sont servis comme fichiers statiques. Un client qui atteint directement cette route et connaît l’URL peut lire le clip. Placez toute la passerelle derrière le VPN réservé aux personnes autorisées à voir ces images. Si les services doivent avoir des droits de lecture distincts sur les clips, ajoutez un contrôle d’accès par incident avant de leur ouvrir cette route.

## Préparer PostgreSQL

1. Créez une base dédiée et deux rôles. Le rôle de migration possède le schéma et les tables. Le rôle applicatif peut se connecter, utiliser le schéma, lire et modifier ses tables et utiliser ses séquences. Accordez les mêmes droits par défaut aux futures tables et séquences créées par le rôle de migration. Réservez la création de rôles, de bases et l’administration du serveur au DBA.
2. Fournissez un `DATABASE_URL` de la forme `postgresql+psycopg://saferoad_app:<secret-encodé>@<hôte-privé>/saferoad?sslmode=verify-full&sslrootcert=/run/ca/postgres.pem`. Montez le certificat racine du fournisseur en lecture seule. Le pilote vérifie la chaîne de confiance et le nom du serveur. [PostgreSQL — vérification TLS](https://www.postgresql.org/docs/17/libpq-ssl.html)
3. Injectez côté serveur `DATABASE_URL`, une valeur aléatoire indépendante pour `AI_API_KEY` (au moins 32 caractères), `MEDIA_DIR=/data/media`, `TRAINING_DIR=/data/training`, `SEED_DEMO_OPERATORS=0` et `CORS_ORIGINS=https://<domaine>`. Les variables préfixées par `VITE_` peuvent être intégrées au JavaScript livré au navigateur.

## Déployer une version

Depuis la racine du dépôt, construisez l’image de l’API et les fichiers statiques de la même révision. Les commandes suivantes ciblent un hôte Linux.

```sh
docker build -f backend/Dockerfile -t saferoad-api:"$RELEASE" .
(cd frontend && npm ci && npm run build)
```

Copiez le contenu de `frontend/dist` dans `/srv/saferoad/web`. Préparez deux fichiers d’environnement accessibles uniquement au compte de déploiement, ou injectez leurs valeurs depuis le gestionnaire de secrets. Le fichier de migration contient le `DATABASE_URL` du propriétaire du schéma. Le fichier de l’API contient le compte applicatif et la configuration ci-dessus.

```sh
docker run --rm --env-file /etc/saferoad/migration.env \
  -v /etc/saferoad/postgres.pem:/run/ca/postgres.pem:ro saferoad-api:"$RELEASE" \
  python -c 'from backend import models; from backend.database import Base, engine, add_missing_columns; Base.metadata.create_all(engine); add_missing_columns(engine)'

docker run -d --name saferoad-api --restart unless-stopped \
  --env-file /etc/saferoad/api.env -p 127.0.0.1:8000:8000 \
  -v /etc/saferoad/postgres.pem:/run/ca/postgres.pem:ro \
  -v saferoad-media:/data/media -v saferoad-training:/data/training \
  saferoad-api:"$RELEASE"
```

Au premier démarrage, provisionnez le premier super admin depuis le terminal de la VM avec `docker exec -it saferoad-api python -m backend.bootstrap_admin`. Saisissez le mot de passe à l’invite masquée. Dans **Accounts**, créez les comptes nominatifs, dont un second super admin pour assurer le déblocage si le premier perd l’accès.

Configurez le domaine VPN, le certificat TLS reconnu par les postes et le proxy. Exemple de routage pour Caddy, avec un nom de domaine et des chemins à adapter. [Caddy — routage d’une application monopage avec API](https://caddyserver.com/docs/caddyfile/patterns)

```caddyfile
saferoad.example.org {
    @backend path /api/* /media/*
    handle @backend {
        reverse_proxy 127.0.0.1:8000
    }
    handle {
        root * /srv/saferoad/web
        try_files {path} /index.html
        file_server
    }
}
```

Vérifiez depuis le VPN que `/api/health` répond, qu’un rechargement de `/operator` ouvre l’application et qu’une session reçoit les mises à jour de `/api/live`. En préproduction, faites remonter un incident de test, lisez le clip, envoyez une alerte, puis vérifiez sa prise en charge. Depuis un poste extérieur au réseau autorisé, les ports de l’API et de PostgreSQL doivent être inaccessibles.

## Sauvegardes et mises à jour

Activez des sauvegardes automatiques chiffrées et choisissez la durée de rétention et la fenêtre de restauration avec l’exploitant. Pour revenir à un instant précis, activez les sauvegardes de base et l’archivage des journaux PostgreSQL, ou l’option équivalente du fournisseur. Sauvegardez séparément les volumes média et entraînement au même point de reprise. Testez la restauration sur une base isolée, jusqu’à l’ouverture d’un incident et de son clip. [PostgreSQL — sauvegarde et restauration](https://www.postgresql.org/docs/17/backup.html)

Pour chaque livraison, identifiez la révision, sauvegardez les données et testez la mise à niveau sur une copie. Le mécanisme actuel crée les tables manquantes et ajoute les colonnes facultatives. Préparez une migration explicite pour un renommage ou une modification destructive. Appliquez la migration une seule fois, remplacez le conteneur API et la version statique, puis refaites les vérifications. Conservez l’image et l’interface précédentes pour un retour arrière compatible avec le schéma.

Le fichier Compose du dépôt sert au développement local. Ses ports PostgreSQL et API sont liés à `127.0.0.1`. La configuration de production ci-dessus utilise des identifiants distincts pour la migration et l’exécution.
