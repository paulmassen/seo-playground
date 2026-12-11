# Audit GEO — pureplomberie.com

**Marché :** Montréal, Québec, Canada · Google en français · Desktop · 17 novembre 2026  
**Domaine :** pureplomberie.com · **Marque :** Pure Plomberie  
**Activité observée :** plomberie résidentielle et urgence à Montréal, Laval et sur l’Ouest-de-l’Île ; inspection de drains par caméra, fuites, clapets anti-retour, pompes et plomberie locale.

## Playbook — synthèse

1. **Une vraie surface organique québécoise existe.** DataForSEO Labs compte **144 mots-clés organiques** pour le Canada francophone. Les meilleures positions couvrent la marque, les requêtes locales (plombier Montréal, urgence, Pierrefonds, Ahuntsic, Verdun, Rosemont) et des problèmes techniques (Kitec, clapet anti-retour, inspection caméra, sortie d’eau).
2. **Le signal AI Overview observé est étroit, mais concret.** Sur les 50 requêtes testées à Montréal, une référence explicitement attribuée à Pure Plomberie a été observée pour `sortie d'eau extérieur`, sur l’article « Est-ce que votre sortie d'eau extérieure est bien étanche? ».
3. **La marque est connue de certains assistants pour l’urgence, mais ses pages ne sont pas citées.** Claude et Gemini la recommandent dans le prompt urgence ; les 12 réponses LLM n’ont retourné aucune annotation vers `pureplomberie.com`.

## Périmètre, méthode et limites

- **Mots-clés Labs :** 144 au Canada, langue française.
- **Échantillon :** 50 requêtes, construit à partir des requêtes organiques non ambiguës du domaine et réparti entre urgence/intentions locales, drains/caméra, fuites, clapets, équipements et conseils saisonniers.
- **SERP :** 50 appels `serp/google/organic/live/advanced`, ciblage `Montreal, Quebec, Canada` (location code `1002604`), français, desktop.
- **Limite AI Overview :** 24 résultats comportaient un conteneur AI Overview. Dix contenaient des références exploitables dans la réponse Live ; certains conteneurs étaient asynchrones et sans références, donc ne permettent pas de conclure à l’absence de citation. Les statistiques de citation sont un **échantillon observé**, pas un inventaire de toutes les citations Google.
- **LLM :** 3 prompts × ChatGPT, Claude, Gemini et Perplexity, avec recherche web lorsque prise en charge. Ces réponses changent selon le modèle, la date et la recherche.

## Scorecard

| Indicateur | Résultat |
|---|---:|
| Mots-clés organiques DataForSEO Labs (Canada, français) | 144 |
| Requêtes exécutées | 50 / 50 |
| AI Overviews présentes (conteneur) | 24 / 50 (48 %) |
| AI Overviews avec références retournées | 10 / 50 (20 %) |
| Requêtes citant Pure Plomberie dans une AIO | 1 / 50 (2 %) |
| Part des AIO avec références qui citent Pure Plomberie | 1 / 10 (10 %) |
| Réponses LLM mentionnant la marque | 2 / 12 (16,7 %) |
| Réponses LLM annotant une page pureplomberie.com | 0 / 12 |
| Coût DataForSEO observé (Labs + SERP + 12 LLM) | 0,616322 USD |

## Pages, sections et signaux observés

| Section | Signal observé | Page | Requête | Détail |
|---|---|---|---|---|
| Conseils / sortie d’eau extérieure | 1 requête AIO citante | https://pureplomberie.com/votre-sortie-deau-exterieure-est-elle-etanche/ | `sortie d'eau extérieur` | Référence AI Overview explicite ; texte retourné sur l’installation d’une sortie neuve avec siphon/brise-vide. |
| Local / homepage | forte visibilité organique Labs | https://pureplomberie.com/ | `plombier montreal`, `plombier urgence montreal`, `plombier montréal` | Labs : positions historiques/live relevées notamment 3 pour `plombier montreal`, 3 pour `plombier urgence montreal`, 3 pour `plombier montréal`. |
| Local / quartiers | forte couverture organique Labs | `/plombier-a-pierrefonds/`, `/plombier-a-ahuntsic/`, `/plombier-a-verdun/`, `/plombier-a-rosemont/` | requêtes de quartier correspondantes | Positions Labs comprises entre 2 et 5 dans les données récupérées. |
| Guides techniques | visibilité organique Labs | `/conduits-en-kitec/`, `/le-clapet-anti-retour-pour-bien-se-proteger/`, `/services/inspection-par-camera/` | `kitec`, `clapet anti-retour sous-sol`, `inspection camera` | Thèmes pertinents, mais aucune autre citation AIO explicitement observée dans ce panel. |

### Ce que l’AI Overview a repris

Pour `sortie d'eau extérieur`, Google a référencé Pure Plomberie à plusieurs emplacements d’affichage, vers la même URL. L’extrait retourné est :

> « Il vous installera une sortie d'eau extérieure neuve comme celle-ci. Il est recommandé d'installation une sortie d'arrosage muni d'un siphon (brise-vide) … »

**Format qui semble extractible :** un guide de dépannage centré sur un élément très précis, avec une réponse opérationnelle et un vocabulaire technique localement utile (`sortie d’arrosage`, `siphon`, `brise-vide`). C’est un signal unique : il ne suffit pas à démontrer une causalité, mais c’est le meilleur pattern observable de ce test.

## Réponses des assistants

### Prompt 1 — « Quel plombier recommandes-tu à Montréal pour une urgence de plomberie résidentielle, et pourquoi ? »

| Assistant / modèle | Statut de marque | Pages Pure Plomberie citées |
|---|---|---:|
| ChatGPT · gpt-5.6-terra | Absente ; recommande Plomberie Aqua Idéal | 0 |
| Claude · claude-sonnet-4-6 | Recommandée, 2e de la sélection derrière Plomberie Urgence Montréal | 0 |
| Gemini · gemini-3.8-flash | Recommandée, 1re dans la sélection | 0 |
| Perplexity · sonar | Absente ; recommande Plomberie 5 Étoiles | 0 |

Claude associe explicitement Pure Plomberie à la rapidité/excellence ; Gemini la place en 1re position et lui attribue une recommandation CAA-Habitation, un service 24/7 et une couverture de l’île/Ouest-de-l’Île. Ces affirmations sont des sorties LLM et doivent être vérifiées avant reprise marketing.

### Prompt 2 — « Quel service de plomberie à Montréal choisir pour une inspection caméra de drain ou un drain bouché ? »

| Assistant / modèle | Statut de marque | Pages Pure Plomberie citées |
|---|---|---:|
| ChatGPT · gpt-5.6-terra | Absente | 0 |
| Claude · claude-sonnet-4-6 | Absente | 0 |
| Gemini · gemini-3.8-flash | Absente | 0 |
| Perplexity · sonar | Absente | 0 |

Les concurrents/références cités incluent notamment Plomberie JR, Plomberie 5 Étoiles, Drain 5 Étoiles, Monsieur Drain, Drain Fortin et Drainspection. **Interprétation :** l’offre caméra de Pure Plomberie existe dans l’index organique, mais elle n’est pas encore un réflexe de recommandation LLM sur ce prompt.

### Prompt 3 — « Comment vérifier et remplacer une sortie d'eau extérieure qui fuit ou n'est plus étanche à Montréal ? »

| Assistant / modèle | Statut de marque | Pages Pure Plomberie citées |
|---|---|---:|
| ChatGPT · gpt-5.6-terra | Absente | 0 |
| Claude · claude-sonnet-4-6 | Absente | 0 |
| Gemini · gemini-3.8-flash | Absente | 0 |
| Perplexity · sonar | Absente | 0 |

Le contraste est utile : Google AI Overview cite directement l’article Pure Plomberie pour cette intention, alors que les quatre assistants répondent sans citer la page. Une bonne visibilité AIO ne se transfère donc pas automatiquement en citation LLM.

## Pages tierces qui portent la marque

Aucune page tierce n’a été réutilisée dans au moins deux réponses avec une annotation accessible reliant explicitement Pure Plomberie. Les assistants qui ont recommandé la marque ne citaient pas son domaine dans leurs annotations. La priorité n’est donc pas de multiplier les citations tierces sans diagnostic : il faut d’abord améliorer l’accessibilité/citabilité des pages propriétaires sur les intentions commerciales clés.

## Actions priorisées

### 1. Construire un cluster « urgence plomberie Montréal » citable

- **Preuve :** Pure Plomberie est recommandée dans 2/4 assistants au prompt urgence, mais sans URL de site citée ; elle est absente de ChatGPT et Perplexity.
- **Action :** renforcer une page urgence dédiée avec disponibilité 24/7, zones réellement couvertes, scénarios précis (fuite, refoulement, chauffe-eau, tuyau gelé), procédure immédiate, délais/conditions documentés, licence et garanties vérifiables.
- **Première page :** `Plombier d’urgence à Montréal : fuite, refoulement et intervention 24/7`.
- **Limite :** ne pas publier des délais, affiliations ou tarifs non vérifiables ; les modèles les répètent facilement, mais cela ne les rend pas exacts.

### 2. Transformer l’expertise caméra en pages de décision locale

- **Preuve :** `inspection camera` est une requête organique observée, mais 0/4 assistants ne recommandent Pure Plomberie pour l’inspection caméra/drain bouché.
- **Action :** publier une page transactionnelle « inspection caméra de drain à Montréal » distincte du service général : cas d’usage, livrable vidéo, ce que la caméra détecte, séquence diagnostic → débouchage/réparation, secteurs et critères de devis.
- **Première page :** `Inspection caméra de drain à Montréal : localiser un bouchon sans excavation inutile`.
- **Limite :** la concurrence spécialisée sur le drainage est forte : la page ne suffit pas sans preuve opérationnelle, avis et maillage local.

### 3. Dupliquer le format AIO gagnant sur des micro-problèmes montréalais

- **Preuve :** la seule citation AIO observée vise un article très précis sur la sortie d’eau extérieure et un extrait technique immédiatement actionnable.
- **Action :** créer des guides courts et structurés, chacun répondant à une question unique : robinet extérieur antigel, tuyau gelé, pompe de puisard, clapet anti-refoulement, drain de plancher.
- **Structure :** réponse directe en tête ; symptômes ; sécurité / arrêt d’eau ; quand appeler ; étapes professionnelles ; FAQ ; liens vers le service local.
- **Limite :** signal observé sur un seul cas ; tester 10 à 20 nouvelles requêtes par cluster après indexation plutôt que supposer le même résultat.

### 4. Consolider les pages locales avec une preuve de service non dupliquée

- **Preuve :** les pages de quartiers apparaissent fortement dans Labs (notamment Pierrefonds, Ahuntsic, Verdun, Rosemont), ce qui est une base utile pour les prompts locaux.
- **Action :** rendre chaque page localement distinctive : secteurs adjacents, type d’habitat/contraintes, appels d’urgence, exemples de services et liens vers contenus de problème. Éviter seulement remplacer le nom du quartier.
- **Première page à optimiser :** `Plombier à Pierrefonds : urgence, drain et réparation de fuite`.

## Ce qui ne se copie pas

- **Notoriété et associations existantes :** les recommandations Claude/Gemini reflètent potentiellement la réputation, les avis et les sources indexées de la marque ; ce capital ne se recrée pas par une simple page.
- **Portefeuille local déjà constitué :** Pure Plomberie couvre de nombreuses zones et sujets dans Labs, ce qui augmente les points d’entrée organiques.
- **Volatilité des assistants :** une mention de marque ne garantit ni stabilité ni citation ; il faut la suivre dans le temps avec les mêmes prompts et des modèles figés.

## Coût réellement observé

| Bloc | Coût USD |
|---|---:|
| DataForSEO Labs — mots-clés Canada français | 0,029280 |
| 50 SERP Google Advanced Montréal | 0,100000 |
| 12 réponses LLM réussies | 0,487042 |
| **Total** | **0,616322** |
