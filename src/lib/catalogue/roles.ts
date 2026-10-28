export const ROLE_GROUPS = [
  {id:"reception", name:"Receptionist", terms:["receptionist","rezeptionist","rezeption","réceptionniste","recepcionista","front office agent","front office supervisor"]},
  {id:"culinary", name:"Cook", terms:["cook","koch","köchin","cuisinier","cuisinière","cocinero","cocinera","chef de partie","commis de cuisine","sous chef"]},
  {id:"housekeeping", name:"Housekeeping Attendant", terms:["housekeeping","housekeeper","gouvernante","zimmermädchen","reinigungskraft","limpieza"]},
  {id:"administration", name:"Administrative Assistant", terms:["administrative assistant","sachbearbeiter","sachbearbeiterin","verwaltungsassistent","auxiliar administrativo","asistente administrativo","assistante administrative"]},
  {id:"nursing", name:"Nurse", terms:["nurse","pflegefachperson","pflegefachfrau","pflegefachmann","infirmier","infirmière","enfermero","enfermera"]},
  // Before the technical groups: "Software Solution Sales Manager" is a sales role, not development.
  {id:"sales", name:"Sales Specialist", terms:["sales","vertrieb","ventas","account manager","business development","alliances","alliance manager","partner manager"]},
  // "Software" alone is a qualifier ("Asset Management Software"); only software roles count.
  {id:"software", name:"Fullstack Developer", terms:["fullstack","full stack","full-stack","frontend","front-end","backend","back-end","software engineer","software engineering","software developer","software development","software entwickler","software entwicklung","softwareentwickler","softwareentwicklung","software ingenieur","software architect","software tester","web developer","web engineer","webentwickler","desarrollador","entwickler","programador"]},
  {id:"ai", name:"AI Engineer", terms:["artificial intelligence","machine learning","ai engineer","ingeniero ia","inteligencia artificial","data scientist","llm","rag engineer"]},
  {id:"systems", name:"Systems Administrator", terms:["system engineer","systems engineer","system administrator","systems administrator","sistemas","systemadministrator","systemadministration","systemingenieur","infrastructure","infraestructura","infrastruktur","it support","ict support","helpdesk","help desk","service desk","servicedesk","desktop support","workplace","it systems","linux support","cloud support","technical support engineer","systems senior engineer","soporte ti","it supporter","ict supporter","supporter in","it techniker","ict techniker","informatiker","client engineer","workplace engineer","systemtechniker","system techniker","it administrator","ict administrator","it spezialist","ict spezialist","it specialist","technology specialist","digital workplace","end user","modern workplace","service desk agent","it koordinator","desk side","deskside","support engineer","1st level","2nd level","3rd level","first level","second level","level support","m365","microsoft 365","office 365"]},
  {id:"cloud", name:"Cloud / DevOps Engineer", terms:["devops","cloud engineer","cloud architect","azure engineer","platform engineer","site reliability"]},
  {id:"network", name:"Network Engineer", terms:["network engineer","network administrator","netzwerk","redes","network security"]},
  {id:"security", name:"Cybersecurity Specialist", terms:["cybersecurity","cyber security","security engineer","security analyst","ciberseguridad","informationssicherheit"]},
  {id:"data", name:"Data Analyst", terms:["data analyst","data engineer","datenanalyst","analista de datos","business intelligence"]},
  {id:"management", name:"Project Manager", terms:["project manager","projektleiter","projektmanager","jefe de proyecto","product manager","product owner"]},
  {id:"finance", name:"Accountant", terms:["accountant","accounting","buchhalter","contable","finance","finanz"]},
  {id:"logistics", name:"Logistics Technician", terms:["logistics","logistik","logística","warehouse","lager","supply chain"]},
];
export const ROLE_OPTIONS = ["Receptionist","Cook","Housekeeping Attendant","Administrative Assistant","Nurse","Fullstack Developer","Frontend Developer","Backend Developer","Software Engineer","AI Engineer","Systems Administrator","IT Support Specialist","Service Desk Engineer","Cloud / DevOps Engineer","Network Engineer","Cybersecurity Specialist","Data Analyst","Project Manager","Accountant","Sales Specialist","Logistics Technician"];
export const INDUSTRY_OPTIONS = ["Information Technology","Software & SaaS","Healthcare","Pharmaceuticals","Banking & Finance","Manufacturing","Logistics","Education","Retail","Hospitality","Public sector","Telecommunications"];
export const normalizeText=(value:string)=>value.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9+#]+/g," ").trim();
export function roleGroup(value:string) {
  const text=normalizeText(value);
  return ROLE_GROUPS.find(group=>group.terms.some(term=>` ${text} `.includes(` ${normalizeText(term)} `)))?.id ?? null;
}

/** Spanish source labels (translated in the UI) for the professional areas used as a search filter. */
export const ROLE_AREA_LABELS: Record<string, string> = {
  software: "Desarrollo de software", ai: "Inteligencia artificial", systems: "Sistemas y soporte IT", cloud: "Cloud y DevOps",
  network: "Redes", security: "Ciberseguridad", data: "Datos y análisis", management: "Gestión de proyectos",
  reception: "Recepción", culinary: "Cocina", housekeeping: "Limpieza y habitaciones", administration: "Administración", nursing: "Enfermería", finance: "Finanzas", sales: "Ventas", logistics: "Logística",
};
