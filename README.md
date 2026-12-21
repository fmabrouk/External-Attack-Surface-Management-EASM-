# <img src="assets/vigie.svg" alt="Vigie" width="160">

Vigie regroupe les rapports Nmap, Nuclei, Subfinder et DNSTwist dans un inventaire local. Filtre les constats par gravité, suis leur résolution et exporte les résultats en JSON.

![Vue d’ensemble de Vigie sur trente jours avec des données fictives](assets/vigie-apercu.jpg)

## Essayer Vigie

Avec Python 3.11 ou plus récent, lance `python simulation.py` depuis la racine du dépôt. Ouvre [Atelier Rivage](http://127.0.0.1:8081/) et clique sur **Voir le scénario**. La simulation utilise une base temporaire indépendante.

[Manuel d’utilisation](MANUEL.md) · [Exemple de rapport fictif](exemple-subfinder.txt)

[Simulation et préparation commerciale](PILOTE.md) · [Logo](assets/vigie.svg) · [Icône](assets/favicon.svg)

Pour tes propres rapports, exécute `python app.py` puis ouvre [Vigie](http://127.0.0.1:8080/). Arrête le serveur lancé en console avec Ctrl+C.

## Utilisation

Sous Windows, **Scanner mon PC** vérifie sept indicateurs de protection du poste en lecture seule. Le [diagnostic local](MANUEL.md#scanner-mon-pc-sous-windows) est disponible dans l’application principale et reste séparé des rapports importés.

Le tableau affiche des données fictives au premier lancement. Les modifications de démonstration disparaissent au rechargement. « Importer un rapport » alimente uniquement « Mes rapports ».

| Source | Format UTF-8 | Données retenues |
| --- | --- | --- |
| Nmap | XML nmaprun | Hôte et services ouverts |
| Nuclei | JSONL | Hôte, nom du constat et gravité |
| Subfinder | Texte ligne par ligne ou JSONL | Noms d’hôtes |
| DNSTwist | Tableau JSON | Variantes et type de permutation, hors original |

Limites de 3 Mo par fichier et 10 000 constats distincts par import. Aucun outil de scan n’est exécuté. Les variantes sont informatives et ne prouvent aucune activité malveillante.

Les dates correspondent aux imports. Chaque combinaison source, hôte et titre produit une ligne. Plusieurs chemins ou ports associés à un même titre Nuclei sur un hôte peuvent donc être regroupés. Un nouvel import actualise la dernière observation et la gravité. La clôture reste manuelle. Cliquer sur une ligne pour clore ou rouvrir le constat. L’export JSON inclut toutes les pages du tableau filtré. Les graphiques portent sur l’espace entier.

La base SQLite vigie.db est stockée en clair à la racine du projet. Réserver cette application sans authentification à un poste local de confiance. Ne pas publier le serveur sur le réseau. Conserver les rapports réels et les exports sensibles hors du dépôt. Vérifier les fichiers sélectionnés avant chaque commit.

## Elasticsearch et Kibana en option

Pour une installation existante, renseigner dans la session PowerShell les variables ELASTIC_URL et KIBANA_URL avec les URL HTTPS de vos services, sans barre finale. Fournir ELASTIC_API_KEY via le gestionnaire de secrets de votre environnement. Cette clé encodée doit permettre la création et l’écriture de l’index vigie-events-v1 et la gestion des vues de données dans Kibana. ELASTIC_CA peut pointer vers le fichier PEM de votre autorité interne.

Lancer `python sync.py` pour envoyer tous les constats de Mes rapports vers Elasticsearch. Les identifiants sont stables. Relancer après les imports ou changements de statut. Aucun document distant n’est supprimé. Si KIBANA_URL est défini et que des données existent, la commande crée ou remplace la vue dédiée vigie-events-v1, nommée Vigie dans Discover, avec last_seen comme champ temporel. Omettre KIBANA_URL pour synchroniser uniquement Elasticsearch.

## Tests

`python -m unittest -v` utilise une base temporaire et simule les services Elastic.

## Design

Interface de travail en français, avec une navigation horizontale, une seule couleur d’action et des repères de gravité accompagnés de libellés. Références de conception [unslop](https://github.com/heydamir/unslop), [Mobbin](https://mobbin.com/) et [ScreensDesign](https://screensdesign.com/).
