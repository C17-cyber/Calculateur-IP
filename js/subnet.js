/**
 * Module 02 : Découpage en sous-réseaux (Socrates)
 * Fichier : js/subnet.js
 */

// --- UTILS : CONVERSIONS ET MANIPULATION DE BITS ---

function ipToInt(ipStr) {
    if (!ipStr) return null;
    const octets = ipStr.toString().trim().split('.');
    if (octets.length !== 4) return null;
    let intVal = 0;
    for (let i = 0; i < 4; i++) {
        const octet = parseInt(octets[i], 10);
        if (isNaN(octet) || octet < 0 || octet > 255) return null;
        intVal = (intVal << 8) | octet;
    }
    return intVal >>> 0;
}

function intToIp(intVal) {
    return [
        (intVal >>> 24) & 255,
        (intVal >>> 16) & 255,
        (intVal >>> 8) & 255,
        intVal & 255
    ].join('.');
}

function cidrToMaskInt(cidr) {
    if (cidr === 0) return 0;
    return (~0 << (32 - cidr)) >>> 0;
}

// --- CLASSIFICATION IANA / RFC ---

function analyserIpEtReservations(ipInt) {
    const ipStr = intToIp(ipInt);
    
    if (ipStr === "255.255.255.255") {
        return {
            routable_public: false,
            type: "Broadcast limité",
            explication: "Adresse de diffusion limitée au segment local (RFC 919 / RFC 1122)."
        };
    }

    if (ipStr === "0.0.0.0") {
        return {
            routable_public: false,
            type: "Adresse non spécifiée (0.0.0.0/32)",
            explication: "Utilisée comme adresse source lors d'une requête DHCP (RFC 1122)."
        };
    }

    const octet1 = (ipInt >>> 24) & 255;
    const octet2 = (ipInt >>> 16) & 255;

    if (octet1 === 127) {
        return {
            routable_public: false,
            type: "Loopback / Boucle locale (127.0.0.0/8)",
            explication: "Réservé au trafic interne de la machine locale."
        };
    }

    if (octet1 === 169 && octet2 === 254) {
        return {
            routable_public: false,
            type: "APIPA / Link-Local (169.254.0.0/16 - RFC 3927)",
            explication: "Attribuée automatiquement en l'absence de serveur DHCP."
        };
    }

    if ((octet1 === 192 && octet2 === 0 && ((ipInt >>> 8) & 255) === 2) ||
        (octet1 === 198 && octet2 === 51 && ((ipInt >>> 8) & 255) === 100) ||
        (octet1 === 203 && octet2 === 0 && ((ipInt >>> 8) & 255) === 113)) {
        return {
            routable_public: false,
            type: "Documentation / Test (RFC 5737)",
            explication: "Adresse réservée exclusivement aux exemples techniques et à la documentation."
        };
    }

    if (octet1 >= 224 && octet1 <= 239) {
        return {
            routable_public: false,
            type: "Classe D - Multicast (224.0.0.0/4)",
            explication: "Destiné à la diffusion simultanée vers un groupe d'hôtes."
        };
    }

    if (octet1 === 100 && octet2 >= 64 && octet2 <= 127) {
        return {
            routable_public: false,
            type: "CGNAT / Shared Address Space (100.64.0.0/10 - RFC 6598)",
            explication: "Réservé aux FAI pour le partage d'IP publiques entre abonnés."
        };
    }

    if (octet1 === 10 ||
       (octet1 === 172 && octet2 >= 16 && octet2 <= 31) ||
       (octet1 === 192 && octet2 === 168)) {
        return {
            routable_public: false,
            type: "Adresse Privée (RFC 1918)",
            explication: "Réservé aux réseaux locaux d'entreprise ou domestiques. Non routable directement sur Internet."
        };
    }

    return {
        routable_public: true,
        type: "Adresse Publique (Global Unicast)",
        explication: "Routable directement sur l'Internet public."
    };
}

// --- FONCTION PRINCIPALE DE DÉCOUPAGE ---

function decouperSousReseaux(ip, cidr, nombre) {
    try {
        let ipStr = (ip || "").toString().trim();
        let cidrClean = (cidr || "").toString().replace('/', '').trim();
        let nbSubnets = parseInt(nombre, 10);

        if (!ipStr) return { erreur: "L'adresse réseau ne peut pas être vide." };
        if (!cidrClean) return { erreur: "Le masque CIDR ne peut pas être vide." };
        if (isNaN(nbSubnets) || nbSubnets <= 0) return { erreur: "Le nombre de sous-réseaux doit être supérieur à 0." };

        const baseIpInt = ipToInt(ipStr);
        if (baseIpInt === null) return { erreur: "Adresse IP invalide (4 octets entre 0 et 255 requis)." };

        const baseCidr = parseInt(cidrClean, 10);
        if (isNaN(baseCidr) || baseCidr < 0 || baseCidr > 32) {
            return { erreur: "Le masque CIDR doit être un entier compris entre 0 et 32." };
        }

        let bitsEmpruntes = 0;
        while ((1 << bitsEmpruntes) < nbSubnets) {
            bitsEmpruntes++;
        }

        const nouveauCidr = baseCidr + bitsEmpruntes;
        if (nouveauCidr > 32) {
            return { erreur: `Impossible de créer ${nbSubnets} sous-réseaux depuis un /${baseCidr} (préfixe /${nouveauCidr} requis, max /32).` };
        }

        const baseMaskInt = cidrToMaskInt(baseCidr);
        const reseauBaseInt = (baseIpInt & baseMaskInt) >>> 0;
        const nouveauMaskInt = cidrToMaskInt(nouveauCidr);
        const tailleBloc = Math.pow(2, 32 - nouveauCidr);

        const subnetsList = [];

        for (let i = 0; i < nbSubnets; i++) {
            const netInt = (reseauBaseInt + (i * tailleBloc)) >>> 0;
            const broadcastInt = (netInt + tailleBloc - 1) >>> 0;

            let premiereIp, derniereIp, nbHotes;

            if (nouveauCidr === 31) {
                premiereIp = intToIp(netInt);
                derniereIp = intToIp(broadcastInt);
                nbHotes = 2;
            } else if (nouveauCidr === 32) {
                premiereIp = intToIp(netInt);
                derniereIp = intToIp(netInt);
                nbHotes = 1;
            } else {
                premiereIp = intToIp(netInt + 1);
                derniereIp = intToIp(broadcastInt - 1);
                nbHotes = Math.max(0, tailleBloc - 2);
            }

            subnetsList.push({
                numero: i + 1,
                adresse_reseau: intToIp(netInt),
                cidr: `/${nouveauCidr}`,
                premiere_ip_utile: premiereIp,
                derniere_ip_utile: derniereIp,
                adresse_broadcast: intToIp(broadcastInt),
                nombre_hotes_utilisables: nbHotes,
                masque_decimal: intToIp(nouveauMaskInt)
            });
        }

        // Structure d'objet exacte attendue par app.js à la ligne 307
        return {
            reseau_origine: `${intToIp(reseauBaseInt)}/${baseCidr}`,
            nouveau_cidr: `/${nouveauCidr}`,
            nouveau_masque: intToIp(nouveauMaskInt),
            hotes_par_sous_reseau: subnetsList[0] ? subnetsList[0].nombre_hotes_utilisables : 0,
            sous_reseaux: subnetsList
        };
    } catch (err) {
        console.error("Erreur dans decouperSousReseaux:", err);
        return { erreur: "Erreur lors du calcul des sous-réseaux : " + err.message };
    }
}

// Rattachement explicite à window
window.decouperSousReseaux = decouperSousReseaux;