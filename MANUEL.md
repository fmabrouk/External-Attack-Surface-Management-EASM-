# Vigie · Manuel d’utilisation

Vigie rassemble des rapports de sécurité déjà produits. Un **actif** est un hôte identifié par son nom ou son adresse IP. Un **constat** est une observation associée à cet actif, par exemple un service ouvert ou un certificat expiré. Le diagnostic Windows se limite au poste local.

## 1. Ouvrir Vigie

Ouvre [http://127.0.0.1:8080/](http://127.0.0.1:8080/). Si la page s’affiche, passe directement à la section 2.

Si le serveur est arrêté, ouvre PowerShell à la racine du dépôt et exécute cette commande avec Python 3.11 ou plus récent.

```powershell
python app.py
```

Garde la fenêtre ouverte et recharge la page. Pour arrêter le serveur lancé dans cette fenêtre, appuie sur **Ctrl+C**. Fermer l’onglet du navigateur laisse le serveur en marche.

## Scanner mon PC sous Windows

Dans [l’application principale](http://127.0.0.1:8080/), clique sur **Scanner mon PC** à côté d’**Importer un rapport**. Le diagnostic concerne le PC qui exécute le serveur Python, y compris si le tableau affiche des données de démonstration. Il est absent de l’atelier sur le port 8081.

Vigie vérifie la protection en temps réel de Defender, les profils public, privé et domaine du pare-feu, la protection BitLocker du disque système, le démarrage sécurisé et les redémarrages demandés par Windows Update. **Indisponible** signifie que Windows n’a pas fourni l’état. Le résultat ne permet pas de déduire si la protection est activée ou désactivée.

Clique sur **Fermer** puis **Voir le diagnostic** pour retrouver le résultat dans cet onglet. **Relancer le diagnostic** actualise les valeurs. Recharger la page efface le résultat. Aucun paramètre Windows n’est modifié et le résultat n’est enregistré ni dans SQLite ni dans Elastic.

Cette vérification ne recherche pas de logiciels malveillants, de mises à jour manquantes ni de ports réseau ouverts.

## 2. Essayer sans modifier les rapports

Dans le menu en haut à droite, sélectionne **Démonstration**. Les données y sont fictives. Recharge la page pour annuler tes modifications de démonstration.

1. Dans **Vue d’ensemble**, clique sur **Critique** dans la liste des constats ouverts.
2. Vérifie que la page **Constats** affiche les filtres **Critique** et **Ouverts**.
3. Clique sur une ligne pour voir l’hôte, la source et les dates. Choisis **Fermer** pour quitter la fiche sans changement ou **Clore le constat** pour changer son statut.
4. Si tu as clos le constat, il disparaît de la liste des ouverts. Sélectionne **Clos**, retrouve la ligne et clique sur **Rouvrir**.

> **Attention lors d’un essai.** Le bouton **Importer un rapport** écrit toujours dans **Mes rapports**, même depuis la démonstration. La version actuelle ne propose aucune suppression depuis l’interface.

## 3. Importer un rapport

Choisis un fichier UTF-8 de 3 Mo maximum contenant au plus 10 000 constats distincts. Un fichier JSONL contient un objet JSON par ligne.

| Source à sélectionner | Fichier attendu | Ce que Vigie affiche |
|---|---|---|
| Nmap | XML avec une racine `nmaprun` | Services dont le port est ouvert |
| Nuclei | JSONL avec `host` ou `matched-at` et `info.name` | Titre et gravité du constat |
| Subfinder | Texte avec un hôte par ligne ou JSONL avec `host` | Sous-domaines observés |
| DNSTwist | Tableau JSON avec `domain` et `fuzzer` | Variantes du domaine, hors entrée originale |

1. Clique sur **Importer un rapport** en haut de la page.
2. Sélectionne la **Source**, puis choisis le fichier correspondant sur ton ordinateur.
3. Clique sur **Importer**. Vigie ouvre **Mes rapports** et indique le nombre de constats traités.
4. Ouvre **Actifs** et recherche un hôte du fichier pour vérifier le résultat.

**Exercice facultatif avec enregistrement permanent.** Choisis **Subfinder** et le fichier [exemple-subfinder.txt](exemple-subfinder.txt) du dossier Dev. Il contient trois lignes, dont une répétée. Le résultat attendu est **2 constats traités**. Recherche `formation.example` dans **Actifs** pour retrouver les deux hôtes fictifs. Si tu veux garder ta base sans données d’essai, reste en démonstration.

### Que se passe-t-il au deuxième import ?

Vigie regroupe les lignes qui ont la même source, le même hôte et le même titre. Il conserve la première observation et actualise la dernière observation ainsi que la gravité. Plusieurs chemins ou ports Nuclei peuvent donc être regroupés sous un même titre.

Un constat déjà clos reste clos, même s’il réapparaît. Un constat absent du dernier fichier reste dans la base. Vérifie les éléments concernés avant de changer leur statut manuellement.

## 4. Lire les graphiques et retrouver un actif

| Élément | Comment le lire |
|---|---|
| **Nouveaux constats** | Chaque point indique les constats enregistrés pour la première fois ce jour-là. Choisis 7 ou 30 jours et survole la courbe pour lire sa valeur. |
| **Constats ouverts** | La répartition compte tous les constats encore ouverts de l’espace sélectionné, quelle que soit leur date. Clique sur une gravité pour afficher la liste correspondante. |
| **Derniers constats** | Le tableau affiche les observations les plus récentes. Ses filtres ne modifient pas les graphiques. |

Les dates correspondent aux **imports dans Vigie**. Un ancien rapport importé aujourd’hui peut donc faire apparaître de nouveaux constats aujourd’hui. La catégorie **Information** inclut les services ouverts, les sous-domaines et les variantes de domaine. Une variante seule ne prouve aucune activité malveillante.

Dans **Actifs**, saisis tout ou partie d’un hôte, puis clique sur sa ligne pour voir ses constats. Dans **Constats**, la recherche porte sur le titre et l’hôte. Clique sur **Filtres** et combine les critères de source, de gravité et de statut. Clique de nouveau sur l’onglet courant pour effacer les filtres et revenir à la première page.

## 5. Exporter ou sauvegarder

- **Exporter une sélection** — Ouvre **Actifs** pour obtenir une synthèse par hôte ou **Constats** pour obtenir les observations individuelles. Applique tes filtres, puis clique sur **Exporter**. Le fichier JSON contient toutes les pages du résultat filtré. Retrouve-le dans les téléchargements de ton navigateur.
- **Sauvegarder la base complète** — Arrête le serveur et toute synchronisation, puis copie `vigie.db` dans un emplacement protégé. L’export JSON du tableau ne permet pas de restaurer la base.

Vigie fonctionne sans authentification et conserve la base en clair. Réserve son utilisation à un poste local de confiance et protège aussi les fichiers exportés.

## 6. Synchroniser avec Elastic, si configuré

Cette étape est facultative. Consulte la [configuration Elastic](README.md#elasticsearch-et-kibana-en-option) avant le premier envoi. Depuis le dossier Dev, exécute `python sync.py` uniquement si la destination est autorisée à recevoir **tous** les constats de **Mes rapports**. Les filtres de l’écran ne limitent pas l’envoi.

Si Kibana est configuré et que la base contient des données, la commande crée ou remplace la vue dédiée **Vigie**. Dans **Discover**, sélectionne cette vue et une période couvrant la dernière importation. Relance la synchronisation après les imports et les changements de statut. Cette intégration a été testée avec des services simulés.

## 7. Résoudre un problème

| Symptôme | Action |
|---|---|
| La page ne répond pas | Vérifie que le serveur tourne et que l’adresse commence par `http://127.0.0.1:8080/`. Lance le serveur comme indiqué en section 1 si nécessaire. |
| PowerShell indique que le port est déjà utilisé | Essaie d’abord d’ouvrir Vigie dans le navigateur. Si un autre service occupe ce port, demande à l’administrateur du poste de vérifier le conflit. |
| « Rapport vide ou invalide » | Vérifie la source sélectionnée, le format et l’encodage. Un XML Nmap sans port ouvert ne produit aucun constat. |
| Le nombre de constats n’augmente pas | Recherche l’hôte et regarde la dernière observation. Le fichier a pu actualiser des lignes existantes. |
| Une ligne est introuvable | Vérifie l’espace sélectionné, puis clique sur **Constats** pour réinitialiser les filtres. Pense à vérifier les éléments clos. |
| Le bouton d’export est grisé | Aucun résultat ne correspond à la sélection. Efface les filtres ou change d’espace. |
