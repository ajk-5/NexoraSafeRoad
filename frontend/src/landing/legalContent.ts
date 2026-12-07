import { language, type Language } from "../i18n/language";
import type { PolicyId } from "./legalPaths";

interface Policy {
  title: string;
  summary: string;
  sections: {
    title: string;
    paragraphs: string[];
    links?: { label: string; href: string }[];
  }[];
}

const cnilRights = "https://www.cnil.fr/fr/mes-demarches/les-droits-pour-maitriser-vos-donnees-personnelles";
const cnilComplaint = "https://www.cnil.fr/fr/adresser-une-plainte";
const osmPrivacy = "https://osmfoundation.org/wiki/Privacy_Policy#Personal_data_we_receive_automatically";
const osmAttribution = "https://www.openstreetmap.org/copyright";

const policies: Record<Language, Record<PolicyId, Policy>> = {
  en: {
    terms: {
      title: "Terms and Conditions",
      summary: "Rules for using the Nexora SafeRoad website and operations console.",
      sections: [
        {
          title: "Access and accounts",
          paragraphs: [
            "The website presents Nexora SafeRoad. The operations console requires an account created by your organization’s administrator. Your role determines which records and actions you can access.",
            "Keep your credentials private, use your own account, and let your administrator know promptly if you suspect anyone has gained access to it.",
          ],
        },
        {
          title: "Incident data and acceptable use",
          paragraphs: [
            "Use incident records and clips only for authorized work. Follow your organization’s rules for viewing, sharing and retaining footage. Share footage through approved channels and access only the records your role permits.",
          ],
        },
        {
          title: "Operational decisions",
          paragraphs: [
            "SafeRoad flags possible incidents for human review and helps operators coordinate a response. An authorized operator checks the available evidence and decides whether and whom to alert.",
            "Use official emergency channels and follow your organization’s dispatch procedures when immediate action is required or the console is unavailable.",
          ],
        },
      ],
    },
    privacy: {
      title: "Privacy Policy",
      summary: "How the public website and operations console use data.",
      sections: [
        {
          title: "Public website",
          paragraphs: [
            "The website can remember your language in your browser. The demo form is a preview and does not transmit the information you enter. Hosting infrastructure may process connection data, such as IP addresses, to serve the site and maintain security.",
          ],
        },
        {
          title: "Operations console",
          paragraphs: [
            "SafeRoad uses account information such as your username, display name and role to sign you in and control access. It records assignments, decisions, alert status and other actions so authorized operators can review and coordinate a response.",
            "Incident records may include the time and location of a detection, the originating camera, an AI assessment and a video clip. Clips can contain identifiable people or vehicles. Access to the console is role-based. Access to stored footage depends on the network and hosting controls used for the deployment.",
          ],
        },
        {
          title: "Map and address services",
          paragraphs: [
            "When you view a console map, your browser requests map tiles from OpenStreetMap. The tile service can receive your IP address and the requested map area. The SafeRoad server may send incident coordinates to IGN’s Géoplateforme to look up a nearby address.",
          ],
          links: [{ label: "OpenStreetMap Foundation privacy policy", href: osmPrivacy }],
        },
        {
          title: "Data controller, retention and your rights",
          paragraphs: [
            "This project notice describes the app’s current behavior. A live deployment has to identify its data controller and privacy contact and specify its legal bases, retention periods or criteria, recipients and any international transfers.",
            "Depending on the processing, you can have rights of access, correction, erasure, restriction, portability and objection. For data held by a deploying organization, use the privacy contact in that organization’s notice. In France, you can also lodge a complaint with the CNIL.",
          ],
          links: [
            { label: "Your data protection rights (CNIL)", href: cnilRights },
            { label: "Lodge a complaint with the CNIL", href: cnilComplaint },
          ],
        },
      ],
    },
    cookies: {
      title: "Cookie Policy",
      summary: "What SafeRoad saves in your browser and how to manage it.",
      sections: [
        {
          title: "Cookies and storage",
          paragraphs: [
            "SafeRoad’s built-in code does not set cookies or include advertising or audience analytics trackers. It uses browser storage for sign-in and interface preferences. A hosting provider or third-party service may have its own policy.",
          ],
        },
        {
          title: "Local storage",
          paragraphs: [
            "The public site and console share your saved language preference. The console also remembers the theme, sidebar layout and per-account alert preferences, including sound and desktop notifications. The browser keeps these preferences until you change them or clear site data.",
          ],
        },
        {
          title: "Session storage",
          paragraphs: [
            "The console keeps an authentication token for the current browser tab. Signing out clears it. The tab also keeps a list of notifications already shown to avoid duplicate desktop alerts. Session storage lasts for the browser tab’s session.",
          ],
        },
        {
          title: "Manage your settings",
          paragraphs: [
            "Use the language selector or console Settings to change preferences. You can clear SafeRoad site data in your browser to remove saved preferences and end the local session. Your browser’s site permissions control whether SafeRoad can show desktop notifications.",
          ],
        },
      ],
    },
    notice: {
      title: "Legal Notice",
      summary: "Project identification, publisher and hosting information, and map credits.",
      sections: [
        {
          title: "Project",
          paragraphs: ["Nexora SafeRoad was developed as part of the SafeCity / DataCity project at EFREI in 2026."],
        },
        {
          title: "Publisher and hosting provider",
          paragraphs: [
            "The legal publisher, publication director, public contact details and hosting provider for a live deployment still need to be confirmed. These details belong to the organization that publishes and operates that deployment.",
          ],
        },
        {
          title: "Map credits",
          paragraphs: ["The console uses map data © OpenStreetMap contributors."],
          links: [{ label: "OpenStreetMap copyright and licence", href: osmAttribution }],
        },
      ],
    },
  },
  fr: {
    terms: {
      title: "Conditions générales d’utilisation",
      summary: "Règles d’utilisation du site et de la console opérationnelle Nexora SafeRoad.",
      sections: [
        {
          title: "Accès et comptes",
          paragraphs: [
            "Le site présente Nexora SafeRoad. L’accès à la console opérationnelle nécessite un compte créé par l’administrateur de votre organisation. Votre rôle détermine les données et les actions auxquelles vous avez accès.",
            "Gardez vos identifiants confidentiels, utilisez votre propre compte et avertissez rapidement votre administrateur si vous pensez qu’une autre personne y a accédé.",
          ],
        },
        {
          title: "Données d’incident et règles d’usage",
          paragraphs: [
            "Consultez les dossiers d’incident et les extraits vidéo uniquement dans le cadre de vos missions autorisées. Respectez les règles de votre organisation pour consulter, partager et conserver les images. Utilisez les canaux approuvés pour le partage et consultez uniquement les dossiers autorisés par votre rôle.",
          ],
        },
        {
          title: "Décisions opérationnelles",
          paragraphs: [
            "SafeRoad signale les incidents possibles pour vérification humaine et aide les opérateurs à coordonner une intervention. Un opérateur habilité vérifie les éléments disponibles et décide s’il faut alerter un service et lequel.",
            "Utilisez les canaux officiels d’urgence et suivez les procédures de votre organisation lorsqu’une intervention immédiate est nécessaire ou lorsque la console est indisponible.",
          ],
        },
      ],
    },
    privacy: {
      title: "Politique de confidentialité",
      summary: "Utilisation des données sur le site public et dans la console opérationnelle.",
      sections: [
        {
          title: "Site public",
          paragraphs: [
            "Le site peut mémoriser votre langue dans votre navigateur. Le formulaire de démonstration est un aperçu et ne transmet pas les informations saisies. L’infrastructure d’hébergement peut traiter des données de connexion, comme l’adresse IP, pour fournir le site et assurer sa sécurité.",
          ],
        },
        {
          title: "Console opérationnelle",
          paragraphs: [
            "SafeRoad utilise les informations de compte, notamment le nom d’utilisateur, le nom affiché et le rôle, pour vous connecter et gérer vos accès. La console consigne les attributions, les décisions, le statut des alertes et d’autres actions pour que les opérateurs habilités puissent coordonner et suivre les interventions.",
            "Un dossier d’incident peut comprendre l’heure et le lieu d’une détection, la caméra d’origine, une analyse de l’IA et un extrait vidéo. Ces extraits peuvent contenir des personnes ou des véhicules identifiables. L’accès à la console dépend du rôle. L’accès aux vidéos stockées dépend des contrôles réseau et de l’hébergement du déploiement.",
          ],
        },
        {
          title: "Services cartographiques et adresses",
          paragraphs: [
            "Lorsque vous consultez une carte dans la console, votre navigateur demande des tuiles cartographiques à OpenStreetMap. Le service peut recevoir votre adresse IP et la zone cartographique demandée. Le serveur SafeRoad peut transmettre les coordonnées d’un incident à la Géoplateforme de l’IGN pour rechercher une adresse à proximité.",
          ],
          links: [{ label: "Politique de confidentialité de la Fondation OpenStreetMap", href: osmPrivacy }],
        },
        {
          title: "Responsable du traitement, conservation et droits",
          paragraphs: [
            "Cette notice décrit le fonctionnement actuel du projet. Pour un déploiement en service, il faut identifier le responsable du traitement et son contact pour la protection des données, puis préciser les bases légales, les durées ou critères de conservation, les destinataires et les éventuels transferts internationaux.",
            "Selon le traitement, vous pouvez disposer de droits d’accès, de rectification, d’effacement, de limitation, de portabilité et d’opposition. Pour les données détenues par l’organisme qui déploie SafeRoad, utilisez le contact indiqué dans sa notice de confidentialité. En France, vous pouvez également adresser une plainte à la CNIL.",
          ],
          links: [
            { label: "Vos droits sur vos données personnelles (CNIL)", href: cnilRights },
            { label: "Adresser une plainte à la CNIL", href: cnilComplaint },
          ],
        },
      ],
    },
    cookies: {
      title: "Politique de cookies",
      summary: "Informations enregistrées dans votre navigateur par SafeRoad et gestion de vos préférences.",
      sections: [
        {
          title: "Cookies et stockage dans le navigateur",
          paragraphs: [
            "Le code de SafeRoad ne dépose pas de cookies et n’intègre pas de traceurs publicitaires ou de mesure d’audience. Il utilise le stockage du navigateur pour la connexion et les préférences d’affichage. L’hébergeur et les services tiers peuvent appliquer leur propre politique.",
          ],
        },
        {
          title: "Stockage local",
          paragraphs: [
            "Le site public et la console utilisent la même préférence de langue. La console conserve aussi le thème, la disposition de la barre latérale et les préférences d’alerte par compte, dont le son et les notifications de bureau. Le navigateur conserve ces préférences jusqu’à leur modification ou à l’effacement des données du site.",
          ],
        },
        {
          title: "Stockage de session",
          paragraphs: [
            "La console conserve un jeton de connexion dans l’onglet du navigateur. La déconnexion le supprime. L’onglet mémorise aussi les notifications déjà affichées pour éviter les doublons. Ces informations sont stockées pendant la session de l’onglet.",
          ],
        },
        {
          title: "Gérer vos préférences",
          paragraphs: [
            "Utilisez le sélecteur de langue ou les paramètres de la console. Vous pouvez effacer les données du site SafeRoad dans votre navigateur pour supprimer les préférences enregistrées et fermer la session locale. Les autorisations du site dans votre navigateur déterminent si SafeRoad peut afficher des notifications de bureau.",
          ],
        },
      ],
    },
    notice: {
      title: "Mentions légales",
      summary: "Identification du projet, informations sur l’éditeur et l’hébergeur, et crédits cartographiques.",
      sections: [
        {
          title: "Projet",
          paragraphs: ["Nexora SafeRoad a été développé dans le cadre du projet SafeCity / DataCity à l’EFREI en 2026."],
        },
        {
          title: "Éditeur et hébergeur",
          paragraphs: [
            "L’éditeur légal, la direction de la publication, les coordonnées publiques et l’hébergeur restent à confirmer pour un déploiement en service. Ces informations concernent l’organisme qui publie et exploite ce déploiement.",
          ],
        },
        {
          title: "Crédits cartographiques",
          paragraphs: ["La console utilise les données cartographiques © les contributeurs d’OpenStreetMap."],
          links: [{ label: "Droits d’auteur et licence OpenStreetMap", href: osmAttribution }],
        },
      ],
    },
  },
};

export function getPolicy(id: PolicyId): Policy {
  return policies[language][id];
}

function localizedHref(path: string): string {
  return new URLSearchParams(location.search).has("lang") ? `${path}?lang=${language}` : path;
}

export function legalHref(id?: PolicyId): string {
  return localizedHref(id ? `/legal/${id}` : "/legal");
}

export function landingHref(): string {
  return localizedHref("/");
}
