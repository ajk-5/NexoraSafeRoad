import type { Language } from "../i18n/language";

type Faq = { id: number } & Record<Language, { question: string; answer: string }>;

export const faqs: Faq[] = [
  {
    id: 1,
    en: {
      question: "How does Nexora protect individual freedoms and comply with the GDPR?",
      answer: "Nexora incorporates privacy by design. Video feeds do not use facial recognition. Data is anonymized in real time and stored on secure sovereign servers in France.",
    },
    fr: {
      question: "Comment Nexora garantit-il le respect du RGPD et des libertés individuelles ?",
      answer: "Nexora intègre la protection de la vie privée dès la conception (Privacy by Design). Aucun flux vidéo n'effectue de reconnaissance faciale. Les données sont anonymisées en temps réel et stockées sur des serveurs souverains sécurisés en France.",
    },
  },
  {
    id: 2,
    en: {
      question: "Do we need to replace our existing cameras and equipment?",
      answer: "No. Nexora works across vendors. It connects directly to more than 95% of video management systems on the market (including Milestone, Genetec, Dahua and Hikvision) and to your existing alert systems through our secure APIs.",
    },
    fr: {
      question: "Devons-nous remplacer nos caméras et équipements existants ?",
      answer: "Non. Nexora est une solution logicielle agnostique. Elle s'interconnecte directement avec plus de 95% des VMS du marché (Milestone, Genetec, Dahua, Hikvision, etc.) ainsi qu'avec vos systèmes d'alertes existants via nos API sécurisées.",
    },
  },
  {
    id: 3,
    en: {
      question: "How long does it usually take to get started?",
      answer: "The initial sovereign cloud deployment takes less than 48 hours. Training for your urban monitoring center operators takes half a day.",
    },
    fr: {
      question: "Quel est le délai moyen de mise en service ?",
      answer: "Le déploiement initial de la solution cloud souveraine prend moins de 48 heures. La formation de vos opérateurs du CSU (Centre de Supervision Urbain) s'effectue en une demi-journée grâce à notre interface intuitive.",
    },
  },
  {
    id: 4,
    en: {
      question: "How do I get access to SafeRoad?",
      answer: "Ask your super admin to create an account for you. Sign in with your username and password. Your role determines which dashboard opens and which incidents you can see.",
    },
    fr: {
      question: "Comment obtenir un accès à SafeRoad ?",
      answer: "Demandez à votre super administrateur de vous créer un compte. Connectez-vous avec votre nom d’utilisateur et votre mot de passe. Votre rôle détermine le tableau de bord qui s’ouvre et les incidents que vous pouvez consulter.",
    },
  },
  {
    id: 5,
    en: {
      question: "Who decides whether a camera detection is a real accident?",
      answer: "An operator reviews the AI assessment, the location and any available video clip. They can mark the detection as a false alarm or confirm an accident. After confirming, they choose which services to alert and send the alert.",
    },
    fr: {
      question: "Qui vérifie qu’un accident signalé par une caméra a bien eu lieu ?",
      answer: "Un opérateur examine l’analyse de l’IA, le lieu du signalement et l’extrait vidéo s’il est disponible. Il peut classer le signalement comme fausse alerte ou confirmer l’accident. Après confirmation, il choisit les services à prévenir et leur envoie l’alerte.",
    },
  },
  {
    id: 6,
    en: {
      question: "What happens if all operators are busy?",
      answer: "New detections wait in a queue. When an operator becomes available, SafeRoad assigns the incident with the highest estimated severity. Among incidents of the same severity, the oldest goes first.",
    },
    fr: {
      question: "Que se passe-t-il si tous les opérateurs sont occupés ?",
      answer: "Les nouveaux signalements restent en file d’attente. Dès qu’un opérateur se libère, SafeRoad lui attribue l’incident dont la gravité estimée est la plus élevée. À gravité égale, le signalement le plus ancien est traité en premier.",
    },
  },
  {
    id: 7,
    en: {
      question: "Which services can an operator alert?",
      answer: "An operator can alert the police, ambulance, fire or roadside assistance services. SafeRoad suggests services based on what the camera detected. The operator can change the selection, give a reason for each service and choose from nearby stations when available.",
    },
    fr: {
      question: "Quels services un opérateur peut-il alerter ?",
      answer: "L’opérateur peut mobiliser la police, les ambulances, les pompiers ou le dépannage. SafeRoad suggère des services à partir des éléments détectés à l’image. L’opérateur peut modifier la sélection, préciser le motif de chaque appel et choisir un centre à proximité si des centres sont répertoriés.",
    },
  },
  {
    id: 8,
    en: {
      question: "What can I do if a service hasn’t accepted my alert?",
      answer: "Open the incident and check the service’s status. If the alert is still pending after 90 seconds, select “Follow up now” to send a reminder. SafeRoad records the reminder in the incident’s activity history.",
    },
    fr: {
      question: "Que faire si un service n’a pas accepté mon alerte ?",
      answer: "Ouvrez l’incident et consultez le statut du service. Si l’alerte est toujours en attente après 90 secondes, sélectionnez « Relancer maintenant ». La relance est enregistrée dans l’historique de l’incident.",
    },
  },
  {
    id: 9,
    en: {
      question: "How can I tell whether responders are on scene?",
      answer: "Open the incident to see the status reported by each alerted service. Once a service operator accepts the alert, they can mark their team as en route, on scene or finished. SafeRoad marks the incident as resolved when every alerted service has finished.",
    },
    fr: {
      question: "Comment savoir si les équipes sont arrivées sur place ?",
      answer: "Ouvrez l’incident pour voir le statut déclaré par chaque service alerté. Après avoir accepté l’alerte, l’opérateur du service peut indiquer que son équipe est en route, qu’elle est sur place ou qu’elle a terminé son intervention. SafeRoad marque l’incident comme résolu lorsque tous les services alertés ont terminé.",
    },
  },
  {
    id: 10,
    en: {
      question: "Can I receive alerts while I’m using another application?",
      answer: "Yes. In Settings, enable desktop notifications and allow them when your browser asks. Use the test notification to check that it appears on your computer. Leave SafeRoad open in a browser tab and keep your computer awake.",
    },
    fr: {
      question: "Puis-je recevoir des alertes pendant que j’utilise une autre application ?",
      answer: "Oui. Dans les paramètres, activez les notifications de bureau et autorisez-les lorsque le navigateur vous le demande. Envoyez une notification de test pour vérifier qu’elle s’affiche sur votre ordinateur. Laissez SafeRoad ouvert dans un onglet et gardez votre ordinateur allumé, hors veille.",
    },
  },
  {
    id: 11,
    en: {
      question: "Where can I switch between French and English?",
      answer: "Use the language selector at the top of this page, or open the menu on a phone. After signing in, you can also choose English or Français under Settings → Language. SafeRoad remembers your choice in this browser.",
    },
    fr: {
      question: "Où choisir entre le français et l’anglais ?",
      answer: "Utilisez le sélecteur de langue en haut de cette page ou ouvrez le menu sur votre téléphone. Après connexion, vous pouvez aussi choisir Français ou English dans Paramètres → Langue. SafeRoad mémorise votre choix dans ce navigateur.",
    },
  },
];
