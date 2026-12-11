# Application de Programmation et d'Inscription aux Sorties

Application web légère et mobile-first permettant de planifier des sorties associatives (ex. : balades en triporteur), de gérer les inscriptions des participants, d'éviter les conflits de créneaux et d'automatiser les notifications par e-mail et agenda.

---

## Fonctionnalités principales

* **Espace Organisateurs (protégé par code PIN) :**
  * Création, modification et annulation de créneaux de sorties.
  * Détection automatique des conflits horaires pour éviter les doubles réservations.
  * Synchronisation automatique avec un agenda Google dédié.
* **Espace Participants :**
  * Consultation en temps réel des sorties programmées et des places disponibles.
  * Inscription et désinscription autonomes depuis ordinateur ou smartphone.
* **Automatisations & Historique :**
  * Envoi d'e-mails automatiques de confirmation, d'annulation et de rappel.
  * Archivage chronologique automatique des sorties passées.

---

## Architecture technique

L'application repose sur une architecture **serverless** (sans serveur dédié à maintenir), gratuite et conçue pour cloisonner l'interface publique des données sensibles :

```text
[Navigateur / Mobile]
        │  (HTTPS / POST)
        ▼
[GitHub Pages] ──► Hébergement statique de l'interface (index.html)
        │
        ▼
[Cloudflare Worker] ──► Passerelle sécurisée :
        │                • Vérification de l'origine (CORS)
        │                • Limitation de débit anti-force brute (Rate Limiting)
        │                • Contrôle de taille des requêtes (max 4 Ko)
        │                • Injection du jeton secret côté serveur
        ▼
[Google Apps Script] ──► Logique métier, envoi d'e-mails et déclencheurs horaires
        │
        ├──► [Google Sheets]   (Base de données : planning, inscriptions, archives)
        └──► [Google Calendar] (Synchronisation des événements)
