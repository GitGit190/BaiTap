const nameGroups = [
  {
    given: [
      "Thảo",
      "Quỳnh",
      "Duy",
      "Huyền",
      "Khải",
      "Trang",
      "Phúc",
      "Ngọc",
      "Hải",
      "Trâm",
    ],
    family: ["Nguyễn", "Trần", "Phạm", "Lê", "Bùi", "Đặng", "Võ", "Phan", "Đỗ"],
  },
  {
    given: [
      "Priya",
      "Arjun",
      "Isha",
      "Rohan",
      "Neha",
      "Vikram",
      "Ananya",
      "Kiran",
      "Meera",
      "Dev",
    ],
    family: [
      "Shah",
      "Nair",
      "Kapoor",
      "Patel",
      "Rao",
      "Iyer",
      "Joshi",
      "Das",
      "Malhotra",
    ],
  },
  {
    given: [
      "Lucía",
      "Mateo",
      "Inés",
      "Diego",
      "Camila",
      "Sofía",
      "Daniel",
      "Alma",
      "Javier",
      "Valeria",
    ],
    family: [
      "Méndez",
      "Rojas",
      "Vega",
      "Castillo",
      "Ortega",
      "Santos",
      "Navarro",
      "Flores",
      "Ríos",
    ],
  },
  {
    given: [
      "Grace",
      "Ethan",
      "Amelia",
      "Sophie",
      "Oliver",
      "Liam",
      "Chloe",
      "Elliot",
      "Nora",
      "Maya",
    ],
    family: [
      "Hayes",
      "Reed",
      "Bennett",
      "Foster",
      "Brooks",
      "Parker",
      "Wells",
      "Carter",
      "Shaw",
    ],
  },
  {
    given: [
      "Aya",
      "Haru",
      "Yuna",
      "Ren",
      "Mina",
      "Yuto",
      "Sora",
      "Kaori",
      "Naomi",
      "Riku",
    ],
    family: [
      "Sato",
      "Ito",
      "Tanaka",
      "Ishii",
      "Kobayashi",
      "Mori",
      "Okada",
      "Aoki",
      "Fujita",
    ],
  },
  {
    given: [
      "Amina",
      "Omar",
      "Layla",
      "Karim",
      "Nadia",
      "Yousef",
      "Mariam",
      "Rami",
      "Salma",
      "Dina",
    ],
    family: [
      "Haddad",
      "Mansour",
      "Saleh",
      "Farah",
      "Nassar",
      "Darwish",
      "Khalil",
      "Habib",
      "Aziz",
    ],
  },
];

export function* demoDisplayNames() {
  for (const { given, family } of nameGroups) {
    for (const lastName of family) {
      for (const firstName of given) yield `${firstName} ${lastName}`;
    }
  }
}

const titlesByTeam: Record<string, readonly string[]> = {
  Web: ["Frontend Developer", "UI Engineer", "QA Engineer"],
  Checkout: ["Product Manager", "Backend Engineer", "QA Engineer"],
  Mobile: ["iOS Engineer", "Android Engineer", "Mobile QA Engineer"],
  Platform: [
    "Platform Engineer",
    "Site Reliability Engineer",
    "Infrastructure Engineer",
  ],
  Analytics: ["Data Analyst", "Analytics Engineer", "Data Scientist"],
  Design: ["Product Designer", "UX Researcher", "Content Designer"],
  "Design Systems": [
    "Design Systems Designer",
    "Design Systems Engineer",
    "Accessibility Specialist",
  ],
  Quality: ["QA Engineer", "Test Automation Engineer", "Quality Analyst"],
  Product: ["Product Manager", "Product Designer", "Product Analyst"],
  Delivery: ["Delivery Manager", "Release Engineer", "Support Specialist"],
  Growth: ["Growth Product Manager", "Frontend Developer", "Growth Analyst"],
  Billing: ["Payments Engineer", "Billing Support Specialist", "QA Engineer"],
  Integrations: [
    "Integration Engineer",
    "Solutions Engineer",
    "API QA Engineer",
  ],
};

export function demoJobTitle(teamName: string, position: number) {
  const category = teamName.replace(/ Team \d+$/, "");
  if (!Object.hasOwn(titlesByTeam, category)) return "Product Specialist";
  const titles = titlesByTeam[category];
  return titles[position % titles.length];
}
