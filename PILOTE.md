# Vigie · Du scénario local au premier client

**Décision proposée** — Présenter Vigie comme un outil local de consolidation de rapports et de suivi de corrections. Pour vendre une surveillance continue, il faudra aussi prouver la couverture des actifs, la fraîcheur des données et la réception des alertes.

## 1. Atelier local sur Windows

Ouvrir [Atelier Rivage](http://127.0.0.1:8081/). Si le serveur est arrêté, lancer dans PowerShell les commandes suivantes.

```powershell
Set-Location 'D:\Projets\EASM_\Dev'
python simulation.py
```

Cette instance utilise une base temporaire distincte de vigie.db. Elle ne contacte aucun hôte du jeu de données. Le bouton **Voir le scénario** ouvre le guide. Utiliser uniquement des fichiers fictifs. L’atelier se réinitialise au redémarrage du processus, pas au rechargement de la page. Pour un serveur lancé au premier plan, Ctrl+C l’arrête. Pour l’instance lancée en arrière-plan, le redémarrage du PC met fin à la session.

| Étape | Résultat attendu |
|---|---|
| Consulter Actifs et Vue d’ensemble | 14 hôtes, 25 constats dont 24 ouverts, 4 sources |
| Clore le seul constat critique | 23 ouverts, aucun critique ouvert |
| Importer [controle-rivage.jsonl](controle-rivage.jsonl) comme Nuclei | 2 lignes traitées, 1 ajout, 26 constats au total |
| Réimporter le même fichier | Toujours 26 constats. Le certificat révoqué reste clos malgré sa réapparition |
| Rouvrir le certificat du portail | 25 ouverts dont 1 critique |
| Cliquer sur Constats, sélectionner uniquement Ouverts et exporter | Le JSON doit contenir 25 objets sur toutes les pages |

Le test automatisé `python -m unittest -v` exerce l’API, le refus d’un fichier invalide et le cycle de réimport. Il ne valide ni le contenu téléchargé par le navigateur ni une installation Elastic réelle. L’atelier ne mesure pas l’exposition de l’ordinateur. Les dates initiales sont simulées.

## 2. Simulation complète à construire

Préparer deux campagnes de rapports fictifs indépendants avec un inventaire de référence. Ajouter les cas suivants à l’atelier et vérifier les résultats avec un analyste.

| Cas | Critère de réussite proposé |
|---|---|
| Rapport incomplet ou absent | Indiquer la source en retard, sans conclure que les problèmes ont disparu |
| Même titre sur deux services distincts | Conserver les deux observations et leurs justificatifs |
| Réapparition confirmée après clôture | Afficher un événement « À revoir », daté et assignable |
| Échec de livraison d’une alerte | Montrer l’échec, permettre une relance et éviter les doublons |
| Restauration après panne | Retrouver inventaire, décisions et historique dans une instance vierge |
| Rapport de direction | Faire correspondre chaque chiffre aux lignes exportées et à la période annoncée |

## 3. Pilote sur données réelles

Commencer sur un poste dédié avec une seule organisation, un périmètre écrit et deux jeux de rapports existants, autorisés et expurgés. Ne pas importer de données confidentielles dans la démonstration. La base principale locale est persistante, en clair et sans suppression intégrée. Prévoir une copie isolée pour le pilote et convenir de sa suppression avant de commencer.

1. Obtenir du propriétaire la liste de référence des actifs et des changements attendus. Conserver les dates réelles des campagnes dans le relevé de contrôle.
2. Comparer les deux lots dans une instance réservée au pilote. Vérifier les écarts ligne à ligne, les doublons, les statuts conservés et les constats regroupés à tort. Les dates actuelles de Vigie indiquent les imports.
3. Faire réaliser à un analyste une revue sans assistance. Mesurer le temps jusqu’à identification du responsable, les écarts inexpliqués et les opérations nécessitant encore un tableur.
4. Tester Elastic uniquement dans un environnement dédié autorisé. Le script actuel transmet toute la base principale et peut remplacer une vue Kibana. Vérifier les droits, les volumes, les dates, les mises à jour et les échecs partiels.
5. Conditions de sortie proposées pour ce jeu contrôlé — aucun écart critique inexpliqué, aucune perte silencieuse, restauration démontrée et validation écrite du rapport par le pilote. Reporter la vente si un de ces points reste ouvert.

## 4. Priorités de commercialisation

| Priorité | Livraison | Preuve attendue |
|---|---|---|
| Avant un pilote sensible | Historique des imports, date source, identifiants stables, aperçu avant validation, réapparitions, suppression et conservation | Chaque constat se rattache à un import. Un retour arrière est testé |
| Avant un accès partagé | Serveur de production, authentification, rôles, journal d’audit, protection des sauvegardes et isolation des organisations | Tests d’accès entre rôles et organisations, revue indépendante, restauration vérifiée |
| Avant une offre de surveillance | Réception récurrente de rapports autorisés, surveillance des retards, alertes, responsables et échéances | Cycle entier suivi du changement à la clôture avec preuve de livraison |
| Avant une première vente | Installation reproductible, mises à jour, support, prix, périmètre contractuel, revue des licences et du traitement des données | Le client peut installer, comprendre, exporter et quitter le service |
| Avant montée en charge | Pagination et recherche côté serveur, mesures de performance, tests de charge et suivi des erreurs | Temps de réponse et volumes convenus avec le client, mesurés sur son cas d’usage |

La première offre à tester serait un pilote accompagné, facturé au forfait pour une organisation, avec deux revues et un rapport de suivi. Valider le prix avec les utilisateurs et le coût réel du support avant de fixer un abonnement.

## 5. Repères produit et design

- [DefectDojo](https://github.com/DefectDojo/django-DefectDojo) couvre dédoublonnage, remédiation et rapports. Priorité pour Vigie — expliquer ce qui change entre deux imports.
- [Faraday](https://github.com/infobyte/faraday) organise les rapports et métriques par espace. Priorité pour Vigie — séparer réellement les données de chaque client.
- [OWASP Amass](https://github.com/owasp-amass/amass) illustre la dimension inventaire de la surface externe. Priorité pour Vigie — différencier actif confirmé, variante à examiner et propriétaire inconnu.
- [Mobbin, Linear](https://mobbin.com/explore/screens/6c3db6e0-7d6a-4d93-bd22-4fbaf0a539e3) et [ScreensDesign, logos](https://screensdesign.com/explore/ui-elements/logos/) servent de références visuelles. Conserver le signe en V et son point, une couleur d’action et des libellés lisibles. Créer ensuite une vue « Depuis le dernier rapport », une fiche avec chronologie et une prévisualisation des imports. Tester le parcours au clavier, sur petit écran et à fort zoom.
- [Documentation Python](https://docs.python.org/3/library/http.server.html) et [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) pour préparer la revue avant hébergement.
