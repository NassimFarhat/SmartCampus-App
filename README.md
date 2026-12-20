# SmartCampus-App : backend NestJS et front Next.js

Plateforme d'admission de l'IIT et de l'ISB (Sfax) construite autour du service IA **SmartCampus-LLM** (dépôt voisin,
à cloner dans le même dossier parent : `docker-compose.yml` construit le service IA depuis `..\SmartCampus-LLM`).
Le candidat pose ses questions à l'assistant ; l'équipe d'admission suit les conversations, gère les formations et
les frais, écrit la FAQ, relance les nouveaux bacheliers et règle l'assistant.

## 1. Ce qui a été fait (vue d'ensemble pour l'équipe)

| Bloc | Ce que c'est | Où |
|---|---|---|
| Backend métier | API REST NestJS : comptes et rôles, fiches candidats, conversations et chat (flux SSE), formations et frais, FAQ, campagnes de relance, statistiques, WhatsApp | `backend/src/modules/` |
| Passerelle vers le service IA | port `AiAssistant` (chat, relance, voix) et port `AiAdministration` (sources, ingestion, réglages) ; adaptateur HTTP avec clé `X-API-Key` | `backend/src/modules/ai/` |
| Base PostgreSQL | tables `app_users`, `app_candidates`, `app_conversations`, `app_messages`, `app_campaigns`, `app_campaign_messages`, `app_faq` (migrations), plus les formations et frais partagés avec le service IA | `backend/src/database/` |
| WhatsApp | webhook signé (API Cloud de Meta), réponses de l'assistant, canal d'envoi des campagnes | `backend/src/modules/whatsapp/`, `deploy/`, `scripts/` |
| Interface candidat | chat avec l'assistant (flux, sources, dictée vocale, lecture à voix haute), profil, FAQ | `frontend/src/app/chat`, `profil`, `faq` |
| Interface d'administration | tableau de bord, conversations, questions sans réponse, candidats (import CSV), campagnes, formations et frais, FAQ, documents, pages du site, réglages de l'assistant, comptes, WhatsApp | `frontend/src/app/admin/` |
| Déploiement | une brique par conteneur, scripts de lancement | `docker-compose.yml`, `demarrer.bat` |

## 2. Rôles et accès

| Rôle | Accès |
|---|---|
| Visiteur | liste des formations (`GET /api/formations`), FAQ publique, inscription, connexion, webhook WhatsApp, `/api/health` |
| Candidat (`Candidate`) | ses propres conversations et son profil (`/api/candidates/me`), chat, voix |
| Administrateur (`Admin`) | tout le reste : candidats, campagnes, formations et frais, FAQ, administration de l'assistant, comptes, statistiques |

Authentification par JWT (en-tête `Authorization: Bearer`), puis garde de rôles. Un candidat ne lit que ses
conversations ; un administrateur ne peut pas se retirer ses droits.

## 3. Routes du backend (port 3001, documentation interactive : `/api/docs`)

| Module | Routes | Droits |
|---|---|---|
| `auth` | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | public, sauf `me` |
| `users` | `GET /api/users`, `PATCH /api/users/:id/role` | admin |
| `candidates` | `GET`/`PATCH /api/candidates/me` ; `GET`/`POST /api/candidates`, `POST /api/candidates/import` (CSV), `GET`/`PATCH`/`DELETE /api/candidates/:id` | candidat (`me`) / admin |
| `conversations` | `POST`/`GET /api/conversations`, `GET`/`PATCH`/`DELETE /api/conversations/:id`, `PATCH /api/conversations/:id/status`, `POST /api/conversations/:id/messages`, `POST /api/conversations/:id/messages/stream` (SSE), `POST /api/conversations/transcribe`, `POST /api/conversations/speak` | connecté |
| `insights` | `GET /api/admin/insights/unanswered`, `POST /api/admin/insights/gaps` | admin |
| `formations` | `GET /api/formations`, `GET /api/formations/:id` (public) ; `POST`/`PATCH`/`DELETE /api/formations/:id` ; `POST`/`PATCH`/`DELETE /api/formations/:id/fees/:feeId` | public / admin |
| `faq` | `GET /api/faq` (public) ; `GET /api/faq/all`, `POST`, `PATCH`/`DELETE /api/faq/:id`, `POST /api/faq/sync` | public / admin |
| `campaigns` | `GET`/`POST /api/campaigns`, `GET /api/campaigns/channels`, `GET`/`DELETE /api/campaigns/:id`, `POST /:id/generate`, `PATCH /:id/messages/:messageId`, `POST /:id/send` | admin |
| `ai` (administration relayée) | `/api/admin/ai/` : `metrics`, `sources`, `sources/publish`, `ingest` (POST et GET), `config` (GET, PUT), `config/rollback/:version`, `cache/clear`, `documents` (GET, POST, DELETE `:id`) | admin |
| `whatsapp` | `GET`/`POST /api/whatsapp/webhook` (public, signature Meta vérifiée) ; `GET /api/admin/whatsapp/status`, `POST /api/admin/whatsapp/test` | public / admin |
| `stats` | `GET /api/stats` | admin |
| `health` | `GET /api/health` | public |

Variables d'environnement du backend (`backend/.env`, modèle : `backend/.env.example`) : `PORT`, `FRONTEND_ORIGIN`,
`DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `AI_SERVICE_URL`,
`AI_SERVICE_API_KEY`, `AI_TIMEOUT_MS`, `CHAT_HISTORY_MESSAGES`, `BACKEND_URL` (+ identifiants WhatsApp, voir plus bas).
Le fichier `.env` n'est pas dans le dépôt (il est créé au premier lancement par `scripts\creer-env.js`).

## 4. Pages du front (port 3000)

| Zone | Pages |
|---|---|
| Authentification | `/login`, `/register` |
| Candidat | `/chat`, `/profil`, `/faq` |
| Administration | `/admin` (tableau de bord), `/admin/conversations`, `/admin/lacunes` (questions sans réponse), `/admin/candidats`, `/admin/campagnes`, `/admin/formations`, `/admin/faq`, `/admin/documents`, `/admin/sources`, `/admin/reglages`, `/admin/utilisateurs`, `/admin/whatsapp` |

## 5. Structure du projet

```
docker-compose.yml, demarrer.bat, arreter.bat   lancement de toutes les briques
backend/
  src/main.ts, app.module.ts                     démarrage, modules
  src/config/                                    variables validées au démarrage
  src/common/                                    gardes (JWT, rôles), intercepteurs, filtres d'erreurs
  src/database/                                  data-source, migrations, seed
  src/modules/<module>/{domain,application,infrastructure,presentation}
  src/testing/                                   doublures pour les tests (dépôts en mémoire, faux service IA)
  test/                                          tests de bout en bout (vraie base PostgreSQL de test)
frontend/
  src/app/                                       pages (App Router)
  src/features/chat/                             écran de l'assistant
  src/components/ui/                             composants (boutons, champs, tableaux, fenêtres)
  src/lib/api/, src/lib/auth/                    client HTTP, flux SSE, session et gardes de rôle
deploy/whatsapp.Dockerfile, scripts/             passerelle WhatsApp (webhook + tunnel), génération du .env
```

## Architecture générale

```
Navigateur (Next.js, port 3000)
   │  HTTP + JWT, flux SSE pour les réponses
   ▼
Backend métier (NestJS, port 3001) ── PostgreSQL (conteneur, port 5433) : comptes, candidats, conversations,
   │  X-API-Key                         campagnes, FAQ + formations et frais (tables partagées)
   ▼
Service IA (FastAPI, port 8001) ── Qdrant (passages, fiches, FAQ) ── Ollama (smartcampus-darja, encodeur)
```

Le navigateur ne parle jamais au service IA : le backend garde l'historique, connaît le profil du candidat,
applique les droits et relaie les réponses. Le navigateur reste sur une seule origine (port 3000) : Next.js relaie
`/api/...` vers le backend (`frontend/next.config.ts`), sans CORS ni appel vers un autre port.

## 6. Lancer (tout dans Docker)

Chaque brique tourne dans son conteneur (`docker-compose.yml`) :

| Conteneur | Rôle | Adresse sur le PC |
|---|---|---|
| `postgres` | base métier : comptes, candidats, conversations, campagnes, FAQ, formations et frais | 127.0.0.1:5433 |
| `qdrant` | base vectorielle du service IA | 127.0.0.1:6333 |
| `llm` | service IA (dossier `..\SmartCampus-LLM`) | http://127.0.0.1:8001/docs |
| `backend` | API NestJS | http://127.0.0.1:3001/api/docs |
| `frontend` | interface Next.js | http://localhost:3000 |
| `whatsapp` | passerelle du webhook + tunnel HTTPS (lancé seulement si WhatsApp est configuré) | — |

Le modèle de langue tourne dans Ollama sur le PC (carte graphique ; modèles partagés avec le reste du travail).

- `demarrer.bat` : lance Docker Desktop et Ollama si besoin, construit les images au premier lancement (10 à 20 min),
  démarre les conteneurs et attend qu'ils répondent. Ensuite : http://localhost:3000.
- `arreter.bat` : arrête les conteneurs (les données restent dans les volumes) et libère la carte graphique.
- `configurer_whatsapp.bat` : enregistre les identifiants Meta et relance le backend et la passerelle WhatsApp.
- `tests.bat` : tests du backend (unitaires et de bout en bout) et types du front. Journal : `logs\tests.log`.
- `ressources.bat` : ce que la plateforme consomme (carte graphique, mémoire). Résultat : `logs\ressources.txt`.

Secrets : `backend\.env` (créé au premier lancement par `scripts\creer-env.js`, jamais copié dans les images).
Journaux des conteneurs : `docker compose logs -f backend` (ou `llm`, `frontend`).
Compte d'administration créé au premier démarrage : `ADMIN_EMAIL` / `ADMIN_PASSWORD` de `backend\.env`.

## 7. Diffusion de messages (campagnes)

Administration > Campagnes > « Nouvelle campagne » :

1. **Destinataires** : les fiches candidats (par école ou par étape), ou **une liste de numéros** collée (une
   personne par ligne : « Nom, numéro ») ou importée d'un fichier CSV ou texte. Un numéro déjà connu retrouve sa fiche
   (« +216 23 599 244 », « 0021623599244 » et « 23 599 244 » sont le même numéro) ; les autres reçoivent une fiche ;
   les lignes sans numéro sont signalées ; un candidat qui a répondu STOP n'est jamais ajouté.
2. **Message** : rédigé par l'assistant pour chaque personne (à relire), ou **le même pour tous** (`{prenom}` est
   remplacé par le prénom) : la campagne est alors prête à envoyer tout de suite.
3. **Canal** : WhatsApp, web (dans le compte du candidat), SMS ou e-mail (simulés tant qu'aucun fournisseur n'est branché).
4. « Envoyer » : chaque message part ; l'écran montre envoyés, écartés (STOP, pas de numéro) et échecs.

## 8. WhatsApp (API Cloud de Meta)

1. Sur developers.facebook.com : créer une application de type Business, ajouter le produit WhatsApp (le numéro de
   test de Meta écrit gratuitement à 5 numéros : ajouter les siens dans la liste des destinataires).
2. `configurer_whatsapp.bat` : y coller `WHATSAPP_TOKEN` (jeton d'accès), `WHATSAPP_PHONE_NUMBER_ID` (identifiant du
   numéro, pas le numéro) et `WHATSAPP_APP_SECRET` (Paramètres > Général > Clé secrète). Il les enregistre dans
   `backend\.env`, relance le backend et la passerelle WhatsApp, vérifie et affiche l'adresse du webhook.
3. Écran « WhatsApp » de l'administration : copier la Callback URL et le Verify token dans Meta (WhatsApp >
   Configuration > Webhook), cocher `messages`. L'adresse du tunnel gratuit change à chaque lancement.
4. « Envoyer l'essai » à son numéro, répondre sur WhatsApp : l'assistant répond.

Règle de WhatsApp : un premier message de l'école (ou plus de 24 h après le dernier message du candidat) doit être un
**modèle approuvé par Meta** (`WHATSAPP_TEMPLATE`, `hello_world` en test) ; le message de la campagne part alors à la
première réponse du candidat. Pour une vraie diffusion, faire approuver un modèle à l'école dans Meta (WhatsApp >
Modèles de message) et mettre son nom dans `WHATSAPP_TEMPLATE`. Seule la route du webhook est joignable depuis
internet, et chaque message reçu doit porter la signature de Meta.

## 9. Architecture du backend (`backend/`)

Architecture hexagonale par module (« ports et adaptateurs ») :

| Couche | Contenu | Dépend de |
|---|---|---|
| `domain/` | entités, règles pures, **ports** (classes abstraites) | rien |
| `application/` | cas d'usage (services) | le domaine et des ports |
| `infrastructure/` | adaptateurs : dépôts TypeORM, client HTTP du service IA, canaux d'envoi | le domaine |
| `presentation/` | contrôleurs REST, DTO validés | l'application |

Modules : `auth` (inscription, connexion, JWT), `users` (comptes, rôles), `candidates` (fiches), `conversations`
(chat, flux SSE, voix, questions sans réponse), `formations` (formations et frais), `faq`, `campaigns` (relances),
`ai` (port vers le service IA et administration relayée), `whatsapp` (webhook signé, réponses de l'assistant,
canal des campagnes), `stats`, `health`.

Principes appliqués :
- **S** : un service par cas d'usage, un contrôleur par ressource, un dépôt par agrégat.
- **O** : un nouveau canal d'envoi (SMS réel, e-mail) = une nouvelle classe `OutboundChannel`, sans toucher aux campagnes.
- **L** : chaque adaptateur respecte le contrat de son port (les tests remplacent les dépôts par des versions en mémoire).
- **I** : port `AiAssistant` (chat, relance, voix) séparé de `AiAdministration` (sources, ingestion, réglages).
- **D** : les cas d'usage reçoivent des ports (classes abstraites servant de jetons d'injection), jamais TypeORM ni HTTP.

Patrons : Dépôt, Adaptateur (service IA), Stratégie (canaux), Observateur (`user.registered` crée la fiche,
`conversation.answered` la complète), Garde (JWT puis rôles), Intercepteur (journal), Filtre d'exceptions
(erreurs du domaine → HTTP), DTO validés (liste blanche), configuration validée au démarrage, migrations.

Règles métier notables : la question et la réponse sont enregistrées ensemble (une panne ne laisse rien
d'orphelin) ; un candidat qui a répondu STOP n'est jamais relancé ; un candidat ne lit que ses conversations ;
un administrateur ne peut pas se retirer ses droits ; la FAQ supprimée est d'abord retirée du service IA.

Tests : 46 unitaires (domaine et cas d'usage avec doublures) et 21 de bout en bout (vraie base PostgreSQL
« smartcampus_e2e », vidée à chaque passage, faux service IA aux mêmes routes, faux WhatsApp).

## 10. Front (`frontend/`)

Next.js (App Router), React 19, Tailwind 4, polices IBM Plex Sans et IBM Plex Sans Arabic installées localement.

- `src/lib/api/` : client HTTP (jeton, erreurs lisibles), lecteur de flux SSE, un objet de service par domaine ;
  les appels partent vers `/api/...` sur la même origine.
- `src/lib/auth/` : session (contexte React), garde de route par rôle.
- `src/components/ui/` : boutons, champs, tableaux, fenêtres modales, notifications.
- `src/features/chat/` : écran de l'assistant (flux, sources avec cosinus, dictée vocale).
- `src/app/` : pages. Candidat : `/chat`, `/profil`, `/faq`. Administration : `/admin` (tableau de bord),
  conversations, questions sans réponse, fiches candidats (import CSV), campagnes, formations et frais, FAQ,
  documents, pages du site et mise à jour de l'index, réglages de l'assistant (versions), comptes.
