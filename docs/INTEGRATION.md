# Intégration des modules dans l'interface

L'interface (`index.html`, `css/style.css`, `js/app.js`) ne fait **aucun calcul réseau**.
Elle charge automatiquement deux fichiers JavaScript s'ils existent, et affiche leurs résultats.

| Module | Responsable | Fichier attendu | Fonction globale à définir |
| :--- | :--- | :--- | :--- |
| Calcul IPv4 | Tom | `js/ipv4.js` | `calculerIPv4(ip, cidr)` |
| Sous-réseaux | Socrates | `js/subnet.js` | `decouperSousReseaux(ip, cidr, nombre)` |

Tant qu'un fichier est absent, l'interface reste utilisable : l'indicateur « Modules » de la barre latérale passe en orange (*En attente*) et un message l'explique à l'utilisateur. Dès que le fichier est ajouté, l'indicateur passe au vert (*Connecté*) sans autre modification.

> Les fonctions peuvent retourner directement un objet **ou** une `Promise`.
> En cas de saisie invalide, retourner `{ erreur: "message lisible" }` : le message est affiché tel quel.

---

## 1. Calcul IPv4 · `js/ipv4.js`

```js
/**
 * @param {string} ip    Adresse IPv4, ex. "192.168.1.10" (format déjà vérifié par l'interface)
 * @param {number} cidr  Préfixe entier entre 0 et 32, ex. 24
 * @returns {object}     Résultat, ou { erreur: "..." }
 */
function calculerIPv4(ip, cidr) { /* ... */ }
```

Objet retourné (mêmes noms de clés que `subnet.py`) :

| Clé | Type | Exemple | Obligatoire |
| :--- | :--- | :--- | :---: |
| `adresse_reseau` | string | `"192.168.1.0"` | oui |
| `adresse_broadcast` | string | `"192.168.1.255"` | oui |
| `premiere_ip_utile` | string | `"192.168.1.1"` | oui |
| `derniere_ip_utile` | string | `"192.168.1.254"` | oui |
| `nombre_hotes_utilisables` | number | `254` | oui |
| `masque_decimal` | string | `"255.255.255.0"` | conseillé |
| `cidr` | string / number | `"/24"` | conseillé |
| `classe` | string | `"C"` | facultatif |
| `type_ip` | string | `"Adresse Privée (RFC 1918)"` | facultatif |
| `routable_public` | string / boolean | `"Non"` | facultatif |
| `explication_routabilite` | string | `"..."` | facultatif |

Les clés facultatives, si présentes, apparaissent dans un encadré sous les résultats.

## 2. Sous-réseaux · `js/subnet.js`

```js
/**
 * @param {string} ip      Adresse réseau, ex. "192.168.1.0"
 * @param {number} cidr    Préfixe du réseau d'origine (0 à 32)
 * @param {number} nombre  Nombre de sous-réseaux souhaités (entier ≥ 1)
 * @returns {object}       Résultat, ou { erreur: "..." }
 */
function decouperSousReseaux(ip, cidr, nombre) { /* ... */ }
```

Objet retourné :

| Clé | Type | Exemple |
| :--- | :--- | :--- |
| `reseau_origine` | string | `"192.168.1.0/24"` |
| `nouveau_cidr` | string / number | `"/26"` |
| `nouveau_masque` | string | `"255.255.255.192"` |
| `hotes_par_sous_reseau` | number | `62` |
| `sous_reseaux` | array | voir ci-dessous |

Chaque élément de `sous_reseaux` (une ligne du tableau) :

```js
{
  numero: 1,                          // facultatif, sinon numérotation automatique
  adresse_reseau: "192.168.1.0",
  cidr: "/26",
  premiere_ip_utile: "192.168.1.1",
  derniere_ip_utile: "192.168.1.62",
  adresse_broadcast: "192.168.1.63",
  nombre_hotes_utilisables: 62
}
```

> Remarque : `subnet.py` est écrit en Python et ne peut pas s'exécuter dans le navigateur.
> Pour l'afficher dans l'interface, sa logique doit être disponible en JavaScript dans `js/subnet.js`.

## 3. Ajouter un module

1. Créer le fichier `js/ipv4.js` ou `js/subnet.js` à la racine du dépôt.
2. Y déclarer la fonction globale correspondante (`function calculerIPv4(...) {...}`).
3. Ouvrir `index.html` : l'indicateur du module passe à *Connecté*.

Aucune modification de `index.html` ou de `js/app.js` n'est nécessaire.
